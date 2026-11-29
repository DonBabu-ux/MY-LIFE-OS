import { officeDocumentRepository } from "../../db/repositories/officeRepositories";
import { writeTextFile } from "./officeStorage";

const escapeXml = (value: string): string =>
  value.replace(/[<>&"']/g, (character) => ({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    '"': "&quot;",
    "'": "&apos;",
  }[character] ?? character));

/** Generates a real, portable SVG chart from local numeric data. */
export const buildBarChartSvg = (
  values: number[],
  labels: string[] = [],
  title = "Chart",
): string => {
  const width = 640;
  const height = 360;
  const left = 56;
  const bottom = 44;
  const top = 48;
  const chartHeight = height - bottom - top;
  const data = values.slice(0, 16).map((value) => (Number.isFinite(value) ? value : 0));
  const max = Math.max(1, ...data.map((value) => Math.abs(value)));
  const barWidth = data.length ? Math.max(8, Math.floor((width - left * 2) / data.length) - 8) : 0;
  const bars = data.map((value, index) => {
    const barHeight = Math.round((Math.abs(value) / max) * chartHeight);
    const x = left + index * Math.floor((width - left * 2) / Math.max(1, data.length)) + 4;
    const y = top + chartHeight - barHeight;
    const label = escapeXml(String(labels[index] ?? index + 1).slice(0, 12));
    return `<rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" rx="4" fill="#3B82F6"/>` +
      `<text x="${x + barWidth / 2}" y="${height - 18}" font-size="11" text-anchor="middle" fill="#475569">${label}</text>` +
      `<text x="${x + barWidth / 2}" y="${Math.max(top + 12, y - 6)}" font-size="10" text-anchor="middle" fill="#1F2937">${escapeXml(String(value))}</text>`;
  }).join("");

  const gridLines = [0, 0.25, 0.5, 0.75, 1].map((fraction) => {
    const y = top + chartHeight * fraction;
    const label = escapeXml((max * (1 - fraction)).toFixed(1));
    return `<line x1="${left}" y1="${y}" x2="${width - left}" y2="${y}" stroke="#E2E8F0"/>` +
      `<text x="${left - 8}" y="${y + 4}" font-size="10" text-anchor="end" fill="#64748B">${label}</text>`;
  }).join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    `<rect width="100%" height="100%" fill="#FFFFFF"/>` +
    `<text x="${left}" y="28" font-size="16" font-weight="600" fill="#111827">${escapeXml(title)}</text>` +
    gridLines + bars +
    `</svg>`;
};

export const exportBarChartSvg = async (input: {
  title: string;
  values: number[];
  labels?: string[];
  sourceId?: string;
}): Promise<{ id: string; path: string; sizeBytes: number }> => {
  const svg = buildBarChartSvg(input.values, input.labels, input.title);
  const file = await writeTextFile("exports", `${input.title}.svg`, svg, "utf8");
  const id = officeDocumentRepository.create({
    title: input.title,
    kind: "image",
    mime: "image/svg+xml",
    path: file.path,
    extension: "svg",
    size_bytes: file.size,
    source_kind: "chart",
    source_id: input.sourceId ?? null,
    metadata: { engine: "local-svg", chartType: "bar" },
  });
  return { id, path: file.path, sizeBytes: file.size };
};
