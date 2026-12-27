import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import net.minecraft.SharedConstants;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.RegistryDataLoader;
import net.minecraft.server.Bootstrap;
import net.minecraft.server.RegistryLayer;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.ServerPacksSource;
import net.minecraft.server.packs.resources.MultiPackResourceManager;
import net.minecraft.tags.TagLoader;
import net.minecraft.world.level.LevelHeightAccessor;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.dimension.LevelStem;
import net.minecraft.world.level.levelgen.NoiseBasedChunkGenerator;
import net.minecraft.world.level.levelgen.RandomState;
import net.minecraft.world.level.validation.DirectoryValidator;

// Offline Java 26.4.1 check. Pass a directory containing water.zip, lava.zip
// and dry.zip made with makePlanet({ocean}). Each pack loads with vanilla alone.
public class VerifyOceans {
    public static void main(String[] args) throws Exception {
        SharedConstants.tryDetectVersion();
        Bootstrap.bootStrap();
        for (String ocean : List.of("water", "lava", "dry")) {
            verify(Path.of(args[0]), ocean);
        }
    }

    private static void verify(Path folder, String ocean) throws Exception {
        var repo = ServerPacksSource.createPackRepository(folder, new DirectoryValidator(path -> false));
        repo.reload();
        var order = List.of("vanilla", "file/" + ocean + ".zip");
        repo.setSelected(order);
        if (!List.copyOf(repo.getSelectedIds()).equals(order)) throw new AssertionError("Missing " + ocean + ".zip");
        try (var manager = new MultiPackResourceManager(PackType.SERVER_DATA, repo.openAllSelected())) {
            var base = RegistryLayer.createRegistryAccess().getAccessForLoading(RegistryLayer.WORLD);
            var tags = TagLoader.loadTagsForExistingRegistries(manager, base);
            var lookups = new ArrayList<>(TagLoader.buildUpdatedLookups(base, tags));
            var world = RegistryDataLoader.load(manager, lookups, RegistryDataLoader.WORLD_REGISTRIES, Runnable::run).join();
            world.listRegistries().forEach(lookups::add);
            var dims = RegistryDataLoader.load(manager, lookups, RegistryDataLoader.DIMENSION_REGISTRIES, Runnable::run).join();
            var stem = dims.lookupOrThrow(Registries.LEVEL_STEM).getOrThrow(LevelStem.OVERWORLD).value();
            var generator = (NoiseBasedChunkGenerator) stem.generator();
            var height = LevelHeightAccessor.create(-64, 384);
            var expected = switch (ocean) {
                case "water" -> Blocks.WATER;
                case "lava" -> Blocks.LAVA;
                case "dry" -> Blocks.AIR;
                default -> throw new IllegalArgumentException(ocean);
            };
            int low = 0, high = 0, naturalDryPockets = 0;
            for (long seed : new long[]{321L, 1234L, -98765L}) {
                var state = RandomState.createForTesting(world.lookupOrThrow(Registries.NOISE),
                    seed, generator.generatorSettings().value());
                var origin = generator.getOrigin(state);
                var originColumn = generator.getBaseColumn(origin.getMiddleBlockX(), origin.getMiddleBlockZ(), height, state);
                System.out.println(ocean + " seed " + seed + " origin " + origin + " ground Y=" + originColumn.findTopSolidBlockY());
                for (int x = -512; x <= 512; x += 32) {
                    for (int z = -512; z <= 512; z += 32) {
                        var column = generator.getBaseColumn(x, z, height, state);
                        var ground = column.findTopSolidBlockY();
                        if (ground < 62) {
                            low++;
                            // Vanilla's aquifers leave a few depressions dry.
                            var actual = column.getBlock(62);
                            if (expected == Blocks.WATER && actual.isAir()) naturalDryPockets++;
                            else if (!actual.is(expected)) throw new AssertionError("Unexpected " + actual);
                            if (!column.getBlock(63).isAir()) throw new AssertionError("Unexpected sea level");
                            if (expected != Blocks.WATER) {
                                for (int y = Math.max(ground + 1, -54); y < 62; y++) {
                                    if (!column.getBlock(y).is(expected))
                                        throw new AssertionError("Wrong basin fill at Y=" + y);
                                }
                            }
                        } else high++;
                    }
                }
            }
            System.out.println(ocean + " basin columns=" + low + " land columns=" + high + " dry pockets=" + naturalDryPockets);
            if (low == 0 || high == 0 || naturalDryPockets >= low) throw new AssertionError("Unexpected ocean generation");
        }
    }
}
