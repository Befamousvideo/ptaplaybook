import site from "../content/site.json";
import { allPages, childrenOf, matchTitle } from "./nav";

const BASE = `https://${site.domain}`;
const TYPE = { "content-type": "text/plain; charset=utf-8" };
const MAX = 2 * 1024 * 1024;

export const llmsHeaders = () => TYPE;

export function isPublic(p) {
  return !p.draft && !p.noindex && p.robots?.index !== false;
}

export function catalog() {
  const home = { path: "/", title: site.home.h1, summary: site.home.lead, home: true };
  return [home, ...allPages()].filter(isPublic);
}

function mdTable(rows) {
  if (!rows?.length) return "";
  const line = (r) => `| ${r.join(" | ")} |`;
  return [line(rows[0]), `| ${rows[0].map(() => "---").join(" | ")} |`, ...rows.slice(1).map(line)].join("\n");
}

function blockText(b) {
  const parts = [];
  if (b.h) parts.push(`### ${b.h}`);
  if (b.p) parts.push(b.p.join("\n\n"));
  if (b.ol) parts.push(b.ol.map((t, i) => `${i + 1}. ${t}`).join("\n"));
  if (b.ul) parts.push(b.ul.map((t) => `- ${t}`).join("\n"));
  if (b.pre) parts.push("```\n" + b.pre + "\n```");
  if (b.table) parts.push(mdTable(b.table));
  if (b.mailing) parts.push(`Mailing address: ${site.name}, a StorenTech company\n${site.mailingAddress}`);
  return parts.join("\n\n");
}

function visibleBlocks(p) {
  const hasKids = childrenOf(p.path).length > 0;
  return (p.blocks || []).filter((b) => !(hasKids && (b.ul || b.ol) && !b.p && (b.ul || b.ol).every((t) => matchTitle(t))));
}

function childList(path) {
  const kids = childrenOf(path).filter(isPublic);
  return kids.length ? kids.map((c) => `- [${c.title}](${BASE}${c.path}): ${c.summary}`).join("\n") : "";
}

function homeBody() {
  const h = site.home;
  const parts = [h.lead];
  for (const s of h.sections) {
    const items = site.pages.filter((p) => p.group === s.group && isPublic(p));
    parts.push(`### ${s.title}\n\n` + items.map((p) => `- [${p.title}](${BASE}${p.path}): ${p.summary}`).join("\n"));
  }
  parts.push("### FAQ\n\n" + h.faq.map((f) => `**${f.q}**\n\n${f.a}`).join("\n\n"));
  return parts.join("\n\n");
}

function pageBody(p, full) {
  if (p.home) return full ? homeBody() : p.summary;
  const parts = [];
  if (p.effectiveDate) parts.push(`Effective date: ${p.effectiveDate}`);
  if (p.flag) parts.push(`Note: ${p.flag}`);
  if (p.summary) parts.push(p.summary);
  if (!full) return parts.filter(Boolean).join("\n\n");
  if (p.steps) parts.push("### Steps\n\n" + p.steps.map((s, i) => `${i + 1}. ${s}`).join("\n"));
  for (const b of visibleBlocks(p)) parts.push(blockText(b));
  const kids = childList(p.path);
  if (kids) parts.push(kids);
  if (p.faq) parts.push("### FAQ\n\n" + p.faq.map((f) => `**${f.q}**\n\n${f.a}`).join("\n\n"));
  if (p.form?.title) parts.push(`### ${p.form.title}` + (p.form.note ? `\n\n${p.form.note}` : ""));
  if (p.mailingAddress) parts.push(`Mailing address: ${site.name}, a StorenTech company\n${site.mailingAddress}`);
  return parts.filter(Boolean).join("\n\n");
}

function pageSection(p, full) {
  return `## ${p.title}\n\n${BASE}${p.path}\n\n${pageBody(p, full)}`;
}

function coreRank(p) {
  if (p.home) return 0;
  if (site.static.some((s) => s.path === p.path)) return 1;
  if (p.steps) return 2;
  if (!p.auto) return 3;
  return 4;
}

function assemble(pages, fullSet, note) {
  return `# ${site.name}\n\n> ${site.description}\n\n${note}Shorter index: [${BASE}/llms.txt](${BASE}/llms.txt)\n\n` +
    pages.map((p) => pageSection(p, fullSet.has(p.path))).join("\n\n") + "\n";
}

export function llmsTxt() {
  const pages = site.pages.filter(isPublic);
  const about = site.static.filter(isPublic);
  return `# ${site.name}\n\n> ${site.description}\n\nFull text of these pages: [${BASE}/llms-full.txt](${BASE}/llms-full.txt)\n\n## Key pages\n` +
    pages.map((p) => `- [${p.title}](${BASE}${p.path}): ${p.summary}`).join("\n") +
    `\n\n## About\n` +
    about.map((p) => `- [${p.title}](${BASE}${p.path})`).join("\n") + "\n";
}

export function llmsFullTxt() {
  const pages = catalog();
  const fullSet = new Set(pages.map((p) => p.path));
  const noteTrim = "Note: this file exceeded ~2 MB with full text for every page, so core pages include full body text and other pages include a summary only.\n\n";
  let out = assemble(pages, fullSet, "");
  if (new TextEncoder().encode(out).length <= MAX) return out;
  const drop = [...pages].sort((a, b) => coreRank(b) - coreRank(a) || b.path.localeCompare(a.path));
  for (const p of drop) {
    if (p.home) break;
    fullSet.delete(p.path);
    out = assemble(pages, fullSet, noteTrim);
    if (new TextEncoder().encode(out).length <= MAX) return out;
  }
  return out;
}
