export const MEDICAL_RECORD_HTML_PREFIX = "mr-html-v1:";

const ALLOWED_TAGS = new Set([
  "b",
  "strong",
  "i",
  "em",
  "u",
  "br",
  "p",
  "div",
  "ul",
  "ol",
  "li",
  "font",
  "span",
]);

const FONT_FAMILIES = new Map([
  ["arial", "Arial"],
  ["georgia", "Georgia"],
  ["courier new", "Courier New"],
  ["verdana", "Verdana"],
]);

const escapeHtml = (value: string) => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;")
  .replaceAll("'", "&#39;");

const escapeAttribute = (value: string) => escapeHtml(value).replaceAll("`", "&#96;");

const attributeValue = (tag: string, name: string) => {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"));
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
};

const safeFontFamily = (value: string) => {
  const normalized = value.replace(/["']/g, "").split(",")[0]?.trim().toLocaleLowerCase("pt-BR") || "";
  return FONT_FAMILIES.get(normalized) || "";
};

const safeSpanStyle = (tag: string) => {
  const declarations = attributeValue(tag, "style").split(";");
  const safe: string[] = [];
  for (const declaration of declarations) {
    const [rawProperty, ...rawValue] = declaration.split(":");
    const property = rawProperty?.trim().toLocaleLowerCase("pt-BR");
    const value = rawValue.join(":").trim();
    if (!property || !value) continue;
    if (property === "font-family") {
      const family = safeFontFamily(value);
      if (family) safe.push(`font-family:${family}`);
    }
    if (property === "font-size" && /^(10|12|14|16|18|20|24|28|32)px$/i.test(value)) {
      safe.push(`font-size:${value.toLocaleLowerCase("pt-BR")}`);
    }
    if (property === "font-weight" && /^(bold|700)$/i.test(value)) safe.push("font-weight:700");
    if (property === "font-style" && /^italic$/i.test(value)) safe.push("font-style:italic");
    if (property === "text-decoration" && /^underline$/i.test(value)) safe.push("text-decoration:underline");
  }
  return safe.join(";");
};

export function sanitizeMedicalRecordHtml(value: string) {
  return String(value || "")
    .replaceAll("\u0000", "")
    .replace(/<!--[\s\S]*?-->|<\/?[a-z][^>]*>/gi, tag => {
      if (tag.startsWith("<!--")) return "";
      const name = tag.match(/^<\/?\s*([a-z0-9]+)/i)?.[1]?.toLocaleLowerCase("pt-BR") || "";
      if (!ALLOWED_TAGS.has(name)) return "";
      const closing = /^<\s*\//.test(tag);
      if (name === "br") return closing ? "" : "<br>";
      if (closing) return `</${name}>`;
      if (name === "font") {
        const family = safeFontFamily(attributeValue(tag, "face"));
        const size = attributeValue(tag, "size");
        const attributes = [
          family ? `face="${escapeAttribute(family)}"` : "",
          /^[1-7]$/.test(size) ? `size="${size}"` : "",
        ].filter(Boolean).join(" ");
        return attributes ? `<font ${attributes}>` : "<font>";
      }
      if (name === "span") {
        const style = safeSpanStyle(tag);
        return style ? `<span style="${escapeAttribute(style)}">` : "<span>";
      }
      if (["p", "div", "li", "ul", "ol"].includes(name)) {
        const inlineJustify = attributeValue(tag, "style").split(";").some(value => /^\s*text-align\s*:\s*justify\s*$/i.test(value));
        if (inlineJustify || /^justify$/i.test(attributeValue(tag, "align"))) return `<${name} style="text-align:justify">`;
      }
      return `<${name}>`;
    });
}

const decodeCodePoint = (code: string, radix: number) => {
  const value = Number.parseInt(code, radix);
  return Number.isInteger(value) && value >= 0 && value <= 0x10ffff
    ? String.fromCodePoint(value)
    : "";
};

const decodeHtmlEntities = (value: string) => value
  .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => decodeCodePoint(code, 16))
  .replace(/&#(\d+);/g, (_, code: string) => decodeCodePoint(code, 10))
  .replaceAll("&nbsp;", " ")
  .replaceAll("&lt;", "<")
  .replaceAll("&gt;", ">")
  .replaceAll("&quot;", '"')
  .replaceAll("&#39;", "'")
  .replaceAll("&amp;", "&");

const htmlToPlainText = (html: string) => decodeHtmlEntities(html
  .replace(/<br\s*\/?\s*>/gi, "\n")
  .replace(/<li(?:\s[^>]*)?>/gi, "• ")
  .replace(/<\/(?:p|div|li|ul|ol)>/gi, "\n")
  .replace(/<[^>]+>/g, ""))
  .replace(/[ \t]+\n/g, "\n")
  .replace(/\n{3,}/g, "\n\n")
  .trimEnd();

export function medicalRecordHtml(value: string) {
  const source = String(value || "");
  if (source.startsWith(MEDICAL_RECORD_HTML_PREFIX)) {
    return sanitizeMedicalRecordHtml(source.slice(MEDICAL_RECORD_HTML_PREFIX.length));
  }
  return escapeHtml(source).replace(/\r?\n/g, "<br>");
}

export function medicalRecordPlainText(value: string) {
  return htmlToPlainText(medicalRecordHtml(value));
}

export function serializeMedicalRecordHtml(html: string) {
  const sanitized = sanitizeMedicalRecordHtml(html);
  return htmlToPlainText(sanitized).trim()
    ? `${MEDICAL_RECORD_HTML_PREFIX}${sanitized}`
    : "";
}

export function normalizeMedicalRecordValue(value: string) {
  return serializeMedicalRecordHtml(medicalRecordHtml(value));
}

export function medicalRecordHasContent(value: string) {
  return Boolean(medicalRecordPlainText(value).trim());
}
