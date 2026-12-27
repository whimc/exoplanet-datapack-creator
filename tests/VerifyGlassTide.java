import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Proxy;
import java.nio.file.Path;
import java.util.*;
import net.minecraft.SharedConstants;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Holder;
import net.minecraft.core.RegistryAccess;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.RegistryDataLoader;
import net.minecraft.server.Bootstrap;
import net.minecraft.server.RegistryLayer;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.server.packs.resources.MultiPackResourceManager;
import net.minecraft.tags.TagLoader;
import net.minecraft.util.RandomSource;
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
        var order = List.of("vanilla", "file/Glass-Tide-26.4.zip");
        repo.setSelected(order);
        check(List.copyOf(repo.getSelectedIds()).equals(order), "Unexpected packs " + repo.getSelectedIds());
        try (var manager = new MultiPackResourceManager(PackType.SERVER_DATA, repo.openAllSelected())) {
            var base = RegistryLayer.createRegistryAccess().getAccessForLoading(RegistryLayer.WORLD);
            var tags = TagLoader.loadTagsForExistingRegistries(manager, base);
            var lookups = new ArrayList<>(TagLoader.buildUpdatedLookups(base, tags));
            var world = RegistryDataLoader.load(manager, lookups, RegistryDataLoader.WORLD_REGISTRIES, Runnable::run).join();
            world.listRegistries().forEach(lookups::add);
            var dims = RegistryDataLoader.load(manager, lookups, RegistryDataLoader.DIMENSION_REGISTRIES, Runnable::run).join();
            var stem = dims.lookupOrThrow(Registries.LEVEL_STEM).getOrThrow(LevelStem.OVERWORLD).value();
            var generator = (NoiseBasedChunkGenerator) stem.generator();
            var state = RandomState.createForTesting(world.lookupOrThrow(Registries.NOISE), 321L, generator.generatorSettings().value());
            var source = generator.getBiomeSource();
            var resolver = source.createUncachedResolver(state);
            var expected = world.lookupOrThrow(Registries.BIOME).get(Identifier.parse("glass_tide:littoral")).orElseThrow();
            check(source.possibleBiomes().equals(Set.of(expected)), "Unexpected Overworld biome set");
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
            for (int x = -64; x <= 0; x += 32) for (int z = 256; z <= 320; z += 32) {
                shoreline.accept(generator.getBaseColumn(x, z, height, state).findTopSolidBlockY());
            }
            check(shoreline.getMin() < 56 && shoreline.getMax() > 68, "Missing coast near -32, 288");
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
            String species = args.length > 4 ? args[4] : "sun_lens";
            for (int i = 0; i < 3; i++) {
                int y = List.of(53, 63, 85).get(i);
                testSurface(world, generator, state, expected, y, block(surfaces.get(i)), glass, formation, species);
            }
        }
    }

    static Block block(String name) {
        return BuiltInRegistries.BLOCK.getValue(Identifier.parse("minecraft:" + name));
    }

    // Provide a level 16x16 floor at a known height to isolate materials and
    // decoration from slopes, neighboring structures and unrelated decorations.
    static void testSurface(RegistryAccess world, NoiseBasedChunkGenerator generator, RandomState state,
                            Holder<Biome> biome, int y, Block expectedFloor, String glass, String formation, String species) {
        var context = new MaterialRuleContext(state.materialSystem(), state,
            new DensityVolume(16, 384, 16, 0, -64, 0), state.samplersWithContext(SamplerContext.EMPTY_UNCACHED),
            (x, h, z) -> biome, Set.of(biome));
        var rule = world.lookupOrThrow(Registries.MATERIAL_RULE)
            .getValue(Identifier.parse("minecraft:overworld/surface")).compile(context);
        var floor = new HashMap<BlockPos, BlockState>();
        for (int x = 0; x < 16; x++) for (int z = 0; z < 16; z++) {
            context.updateXZ(x, z, 0, 0);
            context.updateY(1, 16, y < 63 ? 63 : Integer.MIN_VALUE, y);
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
                        return args[0] == Heightmap.Types.OCEAN_FLOOR_WG ? y + 1 : Math.max(63, y + 1);
                    case "getBiome": return biome;
                    case "getRandom": return random;
                    case "getBlockState":
                        var p = (BlockPos) args[0];
                        var fallback = p.getY() <= y ? Blocks.BASALT : p.getY() < 63 ? Blocks.WATER : Blocks.AIR;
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
        var types = new ArrayList<>(List.of(species, "tide_fan", "glass_reed", "seed_crystal"));
        if (!formation.equals("natural")) types.add(formation);
        for (var name : types) {
            var feature = world.lookupOrThrow(Registries.PLACED_FEATURE).getValue(Identifier.parse("glass_tide:" + name));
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
                    check(top >= 11, "Formation too short: " + top);
                    if (name.equals("arches")) check(feet == 12, "Unexpected arch footprint " + feet);
                    if (name.equals("tables")) check(feet == 21, "Unexpected table footprint " + feet);
                    if (name.equals("spires")) check(feet > 21, "Missing spire cluster");
                }
            }
            if (placed.isEmpty()) continue;
            observed.add(name);
            if (name.equals(formation)) continue;
            if (name.equals("ember_aloe")) {
                check(placed.containsAll(Set.of(Blocks.CRIMSON_STEM, Blocks.SHROOMLIGHT, Blocks.NETHER_WART_BLOCK)), "Missing aloe");
                continue;
            }
            if (name.equals("veil_tree")) {
                check(placed.containsAll(Set.of(Blocks.WARPED_STEM, Blocks.VERDANT_FROGLIGHT, Blocks.WARPED_WART_BLOCK)), "Missing veil tree");
                continue;
            }
            if (name.equals("halo_fern")) {
                check(placed.containsAll(Set.of(Blocks.MOSS_BLOCK, Blocks.OCHRE_FROGLIGHT)), "Missing fern");
                continue;
            }
            check(placed.contains(Blocks.AMETHYST_CLUSTER), "Missing crystal tip on " + name);
            if (name.equals("tide_fan")) check(placed.contains(Blocks.SEA_LANTERN), "Missing sea lantern");
            var tall = Map.of("cyan", "magenta", "magenta", "purple", "orange", "yellow", "lime", "green").get(glass);
            if (name.equals("sun_lens")) check(placed.containsAll(Set.of(block(glass + "_stained_glass"),
                block(tall + "_stained_glass"), Blocks.PEARLESCENT_FROGLIGHT, Blocks.VERDANT_FROGLIGHT)), "Missing sun lens variant");
            if (name.equals("glass_reed")) check(placed.contains(block(glass + "_stained_glass")), "Unexpected reed glass");
        }
        var expected = new HashSet<>(y < 63 ? Set.of("tide_fan") : Set.of(species, "glass_reed", "seed_crystal"));
        if (y >= 63 && !formation.equals("natural")) expected.add(formation);
        check(expected.equals(observed), "Unexpected growths " + observed + " at Y=" + y);
        System.out.println("Y=" + y + " " + expectedFloor + " " + observed);
    }
}
