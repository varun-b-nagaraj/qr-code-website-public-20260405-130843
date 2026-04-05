import { SpeciesLibraryClient } from "@/components/SpeciesLibraryClient";
import { species } from "@/data/species";
import { inatSpeciesMediaBySlug } from "@/data/inat-species-media";
export default function SpeciesPage() {
  const speciesWithMedia = species.map((item) => {
    const media = inatSpeciesMediaBySlug[item.slug];
    if (!media) return item;
    return {
      ...item,
      ...media,
      image: media.cover_image_url || item.image,
    };
  });

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <SpeciesLibraryClient items={speciesWithMedia} />
    </main>
  );
}
