import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.CompletableFuture;
import net.minecraft.SharedConstants;
import net.minecraft.commands.CommandBuildContext;
import net.minecraft.commands.Commands;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.HolderLookup;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.FileToIdConverter;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.RegistryDataLoader;
import net.minecraft.server.Bootstrap;
import net.minecraft.server.RegistryLayer;
import net.minecraft.server.ServerFunctionLibrary;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.server.packs.resources.MultiPackResourceManager;
import net.minecraft.server.packs.resources.PreparableReloadListener;
import net.minecraft.server.permissions.LevelBasedPermissionSet;
import net.minecraft.tags.TagLoader;
import net.minecraft.util.RandomSource;
import net.minecraft.world.flag.FeatureFlags;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.dimension.LevelStem;
import net.minecraft.world.level.levelgen.*;
import net.minecraft.world.level.levelgen.densityfunction.*;
import net.minecraft.world.level.levelgen.material.MaterialRuleContext;
import net.minecraft.world.level.levelgen.placement.FeaturePlacer;
import net.minecraft.world.level.validation.DirectoryValidator;

// Runs against Mojang's Java 26.4.1 classes without opening a game or creating a save.
public class VerifyGlassTide {
    static void check(boolean value, String message) {
        if (!value) throw new AssertionError(message);
    }

    public static void main(String[] args) throws Exception {
        SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();
        var repo = ServerPacksSource.createPackRepository(Path.of(args[0]), new DirectoryValidator(p -> false));
        repo.reload();
        var packs = repo.getAvailableIds().stream().filter(id -> id.startsWith("file/") && id.endsWith(".zip")).toList();
        check(packs.size() == 1, "Expected one planet ZIP, found " + packs);
        var order = List.of("vanilla", packs.getFirst());
        repo.setSelected(order);
        check(List.copyOf(repo.getSelectedIds()).equals(order), "Unexpected packs " + repo.getSelectedIds());
        try (var manager = new MultiPackResourceManager(PackType.SERVER_DATA, repo.openAllSelected())) {
            var base = RegistryLayer.createRegistryAccess().getAccessForLoading(RegistryLayer.WORLD);
            var tags = TagLoader.loadTagsForExistingRegistries(manager, base);
            var lookups = new ArrayList<>(TagLoader.buildUpdatedLookups(base, tags));
            var world = RegistryDataLoader.load(manager, lookups, RegistryDataLoader.WORLD_REGISTRIES, Runnable::run).join();
            world.listRegistries().forEach(lookups::add);
            var dims = RegistryDataLoader.load(manager, lookups, RegistryDataLoader.DIMENSION_REGISTRIES, Runnable::run).join();
            dims.listRegistries().forEach(lookups::add);
            verifyFunctions(manager, HolderLookup.Provider.create(lookups.stream()));
            var stem = dims.lookupOrThrow(Registries.LEVEL_STEM).getOrThrow(LevelStem.OVERWORLD).value();
            var generator = (NoiseBasedChunkGenerator) stem.generator();
            Block ocean = switch (args.length > 5 ? args[5] : "water") {
                case "water" -> Blocks.WATER;
                case "lava" -> Blocks.LAVA;
                case "dry" -> Blocks.AIR;
                default -> throw new IllegalArgumentException("Expected water, lava or dry");
            };
            var settings = generator.generatorSettings().value();
            check(settings.seaLevel() == 63 && settings.defaultFluid().is(ocean), "Wrong ocean settings");
            var state = RandomState.createForTesting(world.lookupOrThrow(Registries.NOISE), 321L, settings);
            var source = generator.getBiomeSource();
            var resolver = source.createUncachedResolver(state);
            var expected = world.lookupOrThrow(Registries.BIOME).get(Identifier.parse("glass_tide:littoral")).orElseThrow();
            check(source.possibleBiomes().equals(Set.of(expected)), "Unexpected Overworld biome set");
            String species = args.length > 4 ? args[4] : "sun_lens";
            boolean hasPlants = !species.equals("none") && !species.equals("off");
            var fan = world.lookupOrThrow(Registries.PLACED_FEATURE).get(Identifier.parse("glass_tide:tide_fan"));
            check(fan.isPresent() == (ocean == Blocks.WATER && hasPlants), "Tide fans should only exist in water worlds");
            int count = 0;
            for (int z = -256; z <= 256; z += 4) for (int x = -256; x <= 256; x += 4) {
                for (int y = -8; y <= 16; y += 12) {
                    check(resolver.getNoiseBiome(x, y, z).equals(expected), "Unexpected sample");
                    count++;
                }
            }
            System.out.println(count + " Glass Tide samples");
            var height = LevelHeightAccessor.create(-64, 384);
            var shoreline = new IntSummaryStatistics();
            int basins = 0, windows = 0;
            // Seed 321's original coast crosses (-32, 288). A different relief
            // can move the shoreline, so cover a wider area around the origin.
            boolean classic = args.length <= 6 || args[6].equals("classic");
            int cx = classic ? -32 : 0, cz = classic ? 288 : 0;
            int radius = classic ? 32 : 240, step = classic ? 32 : 16;
            for (int x = cx - radius; x <= cx + radius; x += step)
              for (int z = cz - radius; z <= cz + radius; z += step) {
                var column = generator.getBaseColumn(x, z, height, state);
                int ground = column.findTopSolidBlockY();
                shoreline.accept(ground);
                // Check the actual column below intact wall rock. Placed features
                // have not been added yet, so a void here is a terrain opening.
                if (ground >= 88 && column.isSolid(48) && !column.isSolid(72) && column.isSolid(87)) windows++;
                if (ground < 62) {
                    var surface = column.getBlock(62);
                    // Vanilla aquifers can leave individual low spots dry.
                    if (ocean == Blocks.WATER && surface.isAir()) continue;
                    check(surface.is(ocean) && column.getBlock(63).isAir(), "Unexpected basin at " + x + ", " + z);
                    basins++;
                }
            }
            if (!classic && args[3].equals("arches")) check(windows > 0, "No windows in the cliffs");
            check(basins > 0, "No sampled basin had the expected fill " + ocean);
            check(shoreline.getMin() < 56 && shoreline.getMax() > 68,
                "Missing coast near " + cx + ", " + cz + " (sampled " + shoreline + ")");
            System.out.println("Coastal heights " + shoreline.getMin() + " to " + shoreline.getMax());
            // Independent expectations for the three specific test heights, which
            // intersect the accent band on the seabed on seed 321.
            var surfaces = switch (args.length > 1 ? args[1] : "basalt") {
                case "basalt" -> List.of("prismarine", "blackstone", "smooth_basalt");
                case "sandstone" -> List.of("red_terracotta", "red_sandstone", "sandstone");
                case "ice" -> List.of("cyan_terracotta", "blue_ice", "packed_ice");
                case "end_stone" -> List.of("crying_obsidian", "purpur_block", "end_stone");
                default -> throw new IllegalArgumentException("Unknown rock");
            };
            String glass = args.length > 2 ? args[2] : "cyan";
            String formation = args.length > 3 ? args[3] : "natural";
            for (int i = 0; i < 3; i++) {
                int y = List.of(53, 63, 85).get(i);
                testSurface(world, generator, state, expected, y, block(surfaces.get(i)), glass, formation, species, ocean);
            }
        }
    }

    // Use the server's function parser and tag loader at the default function
    // permission level. Runtime command effects still require a running world.
    static void verifyFunctions(MultiPackResourceManager manager, HolderLookup.Provider registries) {
        var lister = new FileToIdConverter("function", ".mcfunction");
        var functions = lister.listMatchingResources(manager).keySet().stream()
            .map(lister::fileToId).filter(id -> id.getNamespace().equals("glass_tide")).toList();
        if (functions.isEmpty()) return;

        var flags = FeatureFlags.DEFAULT_FLAGS;
        var commands = Commands.createVanilla(Commands.CommandSelection.DEDICATED, CommandBuildContext.simple(flags));
        var library = new ServerFunctionLibrary(LevelBasedPermissionSet.GAMEMASTER, registries, flags, commands.parseBox());
        library.reload(new PreparableReloadListener.SharedState(manager), Runnable::run,
            CompletableFuture::completedFuture, Runnable::run).join();
        for (var id : functions) check(library.getFunction(id).isPresent(), "Failed to parse " + id);
        var load = library.getTag(Identifier.parse("minecraft:load")).orElseThrow();
        check(load.stream().anyMatch(fn -> functions.contains(fn.id())), "No planet functions in minecraft:load");
        System.out.println("Parsed functions " + functions);
    }

    static Block block(String name) {
        return BuiltInRegistries.BLOCK.getValue(Identifier.parse("minecraft:" + name));
    }

    // Provide a level 16x16 floor at a known height to isolate materials and
    // decoration from slopes, neighboring structures and unrelated decorations.
    static void testSurface(RegistryAccess world, NoiseBasedChunkGenerator generator, RandomState state,
                            Holder<Biome> biome, int y, Block expectedFloor, String glass, String formation,
                            String species, Block ocean) {
        boolean submerged = ocean != Blocks.AIR && y < 62;
        var context = new MaterialRuleContext(state.materialSystem(), state,
            new DensityVolume(16, 384, 16, 0, -64, 0), state.samplersWithContext(SamplerContext.EMPTY_UNCACHED),
            (x, h, z) -> biome, Set.of(biome));
        var rule = world.lookupOrThrow(Registries.MATERIAL_RULE)
            .getValue(Identifier.parse("minecraft:overworld/surface")).compile(context);
        var floor = new HashMap<BlockPos, BlockState>();
        for (int x = 0; x < 16; x++) for (int z = 0; z < 16; z++) {
            context.updateXZ(x, z, 0, 0);
            context.updateY(1, 16, submerged ? 63 : Integer.MIN_VALUE, y);
            var ground = rule.tryApply(x, y, z);
            check(ground.is(expectedFloor), "Unexpected floor at Y=" + y);
            floor.put(new BlockPos(x, y, z), ground);
        }

        var random = RandomSource.create(10757L);
        var blocks = new HashMap<BlockPos, BlockState>();
        var level = (WorldGenLevel) Proxy.newProxyInstance(WorldGenLevel.class.getClassLoader(),
            new Class<?>[]{WorldGenLevel.class}, (obj, method, args) -> {
                switch (method.getName()) {
                    case "ensureCanWrite": return true;
                    case "getMinY": return -64;
                    case "getHeight":
                        if (args == null) return 384;
                        return submerged && args[0] != Heightmap.Types.OCEAN_FLOOR_WG ? 63 : y + 1;
                    case "getBiome": return biome;
                    case "getRandom": return random;
                    case "getBlockState":
                        var p = (BlockPos) args[0];
                        var fallback = p.getY() <= y ? expectedFloor : p.getY() < 63 ? ocean : Blocks.AIR;
                        return blocks.getOrDefault(p, fallback.defaultBlockState());
                    case "setBlock":
                        blocks.put(((BlockPos) args[0]).immutable(), (BlockState) args[1]);
                        return true;
                    default:
                        if (method.isDefault()) return InvocationHandler.invokeDefault(obj, method, args);
                        throw new IllegalStateException("Unhandled fixture call " + method);
                }
            });

        var placer = new FeaturePlacer(level, generator);
        var observed = new HashSet<String>();
        var types = new ArrayList<String>();
        if (!species.equals("off")) {
            types.addAll(List.of("glass_reed", "seed_crystal"));
            if (!species.equals("none")) {
                types.add(species);
                if (ocean == Blocks.WATER) types.add("tide_fan");
            }
        }
        for (var name : List.of("glass_reed", "seed_crystal")) {
            var id = Identifier.parse("glass_tide:" + name);
            check(world.lookupOrThrow(Registries.PLACED_FEATURE).get(id).isPresent() == types.contains(name),
                "Unexpected crystal density for " + name);
        }
        if (!formation.equals("natural")) types.add(formation);
        for (var name : types) {
            var feature = world.lookupOrThrow(Registries.PLACED_FEATURE).getValue(Identifier.parse("glass_tide:" + name));
            check(feature != null && biome.value().getGenerationSettings().hasFeature(feature), "Missing feature " + name);
            var placed = new HashSet<Block>();
            for (int run = 0; run < 96; run++) {
                blocks.clear();
                blocks.putAll(floor);
                placer.placeWithBiomeCheck(feature, random, new BlockPos(0, -64, 0));
                var structure = new HashSet<BlockPos>();
                blocks.forEach((p, b) -> {
                    if (p.getY() > y) {
                        placed.add(b.getBlock());
                        structure.add(p);
                    }
                });
                if (!structure.isEmpty() && name.equals(formation)) {
                    int top = structure.stream().mapToInt(BlockPos::getY).max().orElseThrow() - y;
                    int feet = (int)structure.stream().filter(p -> p.getY() == y + 1).count();
                    var footprints = switch (name) {
                        case "arches" -> Set.of(55, 68, 41, 60);
                        case "hoodoos" -> Set.of(71, 69, 65, 67);
                        case "flatirons" -> Set.of(73, 63, 71, 68);
                        case "tables" -> Set.of(21);
                        case "spires" -> Set.of(31);
                        case "calderas" -> Set.of(89);
                        case "fins" -> Set.of(42);
                        case "geodes", "helix" -> Set.of(37);
                        default -> throw new IllegalArgumentException("Unknown formation " + name);
                    };
                    check(footprints.contains(feet), "Unexpected " + name + " footprint " + feet);
                    check(top >= (name.equals("calderas") ? 8 : 11), name + " too short: " + top);
                }
            }
            if (placed.isEmpty()) continue;
            observed.add(name);
            checkMaterials(name, placed, glass);
        }
        var expected = new HashSet<String>();
        if (!submerged) {
            expected.addAll(types);
            expected.remove("tide_fan");
        } else if (types.contains("tide_fan")) expected.add("tide_fan");
        check(expected.equals(observed), "Unexpected growths " + observed + " at Y=" + y);
        System.out.println("Y=" + y + " " + expectedFloor + " " + observed);
    }

    static void checkMaterials(String name, Set<Block> placed, String glass) {
        var tall = Map.of("cyan", "magenta", "magenta", "purple", "orange", "yellow", "lime", "green").get(glass);
        var required = switch (name) {
            case "arches", "hoodoos", "flatirons", "tables", "spires" -> List.<String>of(); // Active geology supplies their palette.
            case "calderas" -> List.of("magma_block", "glowstone");
            case "fins" -> List.of("bone_block");
            case "geodes" -> List.of("amethyst_block", "purple_stained_glass");
            case "helix" -> List.of("polished_blackstone", "sea_lantern");
            case "ember_aloe" -> List.of("crimson_stem", "shroomlight", "nether_wart_block");
            case "veil_tree" -> List.of("warped_stem", "verdant_froglight", "warped_wart_block");
            case "halo_fern" -> List.of("moss_block", "ochre_froglight");
            case "bell_cap" -> List.of("orange_concrete", "shroomlight");
            case "copper_palm" -> List.of("copper_block", "oxidized_copper");
            case "star_lily" -> List.of("pink_concrete", "pearlescent_froglight");
            case "coil_vine" -> List.of("blue_terracotta", "light_blue_stained_glass", "sea_lantern");
            case "sun_lens" -> List.of("amethyst_cluster", glass + "_stained_glass", tall + "_stained_glass",
                "pearlescent_froglight", "verdant_froglight");
            case "tide_fan" -> List.of("amethyst_cluster", "sea_lantern");
            case "glass_reed" -> List.of("amethyst_cluster", glass + "_stained_glass");
            case "seed_crystal" -> List.of("amethyst_cluster");
            default -> throw new IllegalArgumentException("Unknown feature " + name);
        };
        for (var material : required) check(placed.contains(block(material)), name + " missing " + material);
    }
}
