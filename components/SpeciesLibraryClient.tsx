import Link from "next/link";
import researchSections from "@/data/research-sections.json";
import { Species } from "@/lib/types";

type SectionId =
  | "plants"
  | "birds"
  | "mammals"
  | "amphibians"
  | "fish"
  | "reptiles"
  | "insects";

type SectionConfig = {
  id: SectionId;
  title: string;
  sourceFile: string;
  pdfPath: string;
  speciesSlugs: string[];
};

type TableColumn = {
  key: string;
  title: string;
};

interface SpeciesLibraryClientProps {
  items: Species[];
}

const sections = researchSections as SectionConfig[];

const sectionColumns: Record<SectionId, TableColumn[]> = {
  plants: [
    { key: "species", title: "Species" },
    { key: "scientific", title: "Scientific Name" },
    { key: "group", title: "Plant Group" },
    { key: "status", title: "Native Status" },
    { key: "zone", title: "Typical Park Zone" },
    { key: "pdf", title: "PDF Profile" },
  ],
  birds: [
    { key: "species", title: "Species" },
    { key: "scientific", title: "Scientific Name" },
    { key: "group", title: "Bird Group" },
    { key: "where", title: "Where Usually Seen" },
    { key: "status", title: "Native Status" },
    { key: "pdf", title: "PDF Profile" },
  ],
  mammals: [
    { key: "species", title: "Species" },
    { key: "scientific", title: "Scientific Name" },
    { key: "group", title: "Mammal Group" },
    { key: "habitat", title: "Habitat Focus" },
    { key: "status", title: "Native Status" },
    { key: "pdf", title: "PDF Profile" },
  ],
  amphibians: [
    { key: "species", title: "Species" },
    { key: "scientific", title: "Scientific Name" },
    { key: "group", title: "Amphibian Group" },
    { key: "water", title: "Water Dependence" },
    { key: "where", title: "Best Viewing Area" },
    { key: "pdf", title: "PDF Profile" },
  ],
  fish: [
    { key: "species", title: "Species" },
    { key: "scientific", title: "Scientific Name" },
    { key: "group", title: "Fish Group" },
    { key: "water", title: "Water Type" },
    { key: "role", title: "Ecological Role" },
    { key: "pdf", title: "PDF Profile" },
  ],
  reptiles: [
    { key: "species", title: "Species" },
    { key: "scientific", title: "Scientific Name" },
    { key: "group", title: "Reptile Group" },
    { key: "zone", title: "Basking / Movement Zone" },
    { key: "status", title: "Native Status" },
    { key: "pdf", title: "PDF Profile" },
  ],
  insects: [
    { key: "species", title: "Species" },
    { key: "scientific", title: "Scientific Name" },
    { key: "group", title: "Insect Group" },
    { key: "role", title: "Pollination / Food-Web Role" },
    { key: "season", title: "Season Cue" },
    { key: "pdf", title: "PDF Profile" },
  ],
};

function excerpt(text: string, wordLimit: number) {
  const trimmed = text.replace(/\s+/g, " ").trim();
  if (!trimmed) return "-";
  const words = trimmed.split(" ");
  if (words.length <= wordLimit) return trimmed;
  return `${words.slice(0, wordLimit).join(" ")}...`;
}

function inferWaterDependence(item: Species) {
  const combined = `${item.habitat} ${item.parkLocation}`.toLowerCase();
  if (combined.includes("permanent") || combined.includes("pond") || combined.includes("stream") || combined.includes("creek")) {
    return "High";
  }
  if (combined.includes("wet") || combined.includes("shore") || combined.includes("pool")) {
    return "Moderate";
  }
  return "Variable";
}

function inferWaterType(item: Species) {
  const habitat = item.habitat.toLowerCase();
  if (habitat.includes("river") || habitat.includes("stream") || habitat.includes("creek")) return "Flowing + Pools";
  if (habitat.includes("pond") || habitat.includes("lake") || habitat.includes("reservoir")) return "Still / Slow Water";
  return "Mixed Freshwater";
}

function pdfPageForSpecies(rowIndex: number) {
  return rowIndex + 2;
}

function cellValue(sectionId: SectionId, key: string, item: Species, rowIndex: number, pdfPath: string) {
  if (key === "species") {
    return (
      <div>
        <Link href={`/species/${item.slug}`} className="font-semibold text-county-blue underline-offset-2 hover:underline">
          {item.commonName}
        </Link>
      </div>
    );
  }

  if (key === "scientific") return <span className="italic">{item.scientificName}</span>;
  if (key === "group") return item.subcategory || "General";
  if (key === "status") return item.nativeStatusRaw || item.nativeStatus;
  if (key === "zone") return excerpt(item.parkLocation, 8);
  if (key === "where") return excerpt(item.parkLocation, 9);
  if (key === "habitat") return excerpt(item.habitat, 9);
  if (key === "water") return sectionId === "fish" ? inferWaterType(item) : inferWaterDependence(item);
  if (key === "role") return excerpt(item.ecologicalRole, 8);
  if (key === "season") return excerpt(item.funFact, 8);

  if (key === "pdf") {
    return (
      <Link href={`${pdfPath}#page=${pdfPageForSpecies(rowIndex)}`} target="_blank" className="text-county-blue underline-offset-2 hover:underline">
        Open PDF
      </Link>
    );
  }

  return "-";
}

export function SpeciesLibraryClient({ items }: SpeciesLibraryClientProps) {
  const bySlug = new Map(items.map((item) => [item.slug, item]));

  return (
    <section className="space-y-8 rounded-2xl bg-white p-6 shadow-sm sm:p-8">
      <header>
        <h1 className="text-3xl font-semibold text-county-green">Research Library</h1>
        <p className="mt-2 text-county-text-secondary">
          Structured by section instead of tabs. Each section includes a table and one dedicated PDF with 10 species, photos, and citations.
        </p>
      </header>

      <div className="overflow-hidden rounded-xl border border-county-panel">
        <table className="min-w-full border-collapse text-left text-sm">
          <thead className="bg-[#6c4f75] text-white">
            <tr>
              <th className="px-3 py-3 font-semibold">Section</th>
              <th className="px-3 py-3 font-semibold">Research Source</th>
              <th className="px-3 py-3 font-semibold">Species in PDF</th>
              <th className="px-3 py-3 font-semibold">Download</th>
            </tr>
          </thead>
          <tbody>
            {sections.map((section, index) => (
              <tr key={section.id} className={index % 2 === 0 ? "bg-[#efefef]" : "bg-[#dadada]"}>
                <td className="px-3 py-2 font-semibold text-county-text">{section.title}</td>
                <td className="px-3 py-2 text-county-text">{section.sourceFile}</td>
                <td className="px-3 py-2 text-county-text">{section.speciesSlugs.length}</td>
                <td className="px-3 py-2">
                  <Link href={section.pdfPath} target="_blank" className="text-county-blue underline-offset-2 hover:underline">
                    Open {section.title} PDF
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sections.map((section) => {
        const rows = section.speciesSlugs.map((slug) => bySlug.get(slug)).filter((item): item is Species => Boolean(item));
        const columns = sectionColumns[section.id];

        return (
          <section key={section.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-2xl font-semibold text-county-dark-green">{section.title}</h2>
              <Link href={section.pdfPath} target="_blank" className="text-sm font-semibold text-county-blue underline-offset-2 hover:underline">
                Download {section.title} Reference PDF
              </Link>
            </div>

            <div className="overflow-x-auto rounded-xl border border-county-panel">
              <table className="min-w-full border-collapse text-left text-sm">
                <thead className="bg-[#6c4f75] text-white">
                  <tr>
                    {columns.map((column) => (
                      <th key={`${section.id}-${column.key}`} className="px-3 py-3 font-semibold">
                        {column.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((item, index) => (
                    <tr key={`${section.id}-${item.slug}`} className={index % 2 === 0 ? "bg-[#efefef]" : "bg-[#dadada]"}>
                      {columns.map((column) => (
                        <td key={`${item.slug}-${column.key}`} className="px-3 py-2 text-county-text align-top">
                          {cellValue(section.id, column.key, item, index, section.pdfPath)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </section>
  );
}
