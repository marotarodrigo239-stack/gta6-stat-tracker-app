// Pure text-parsing half of the OCR feature (no UI imports, unit-testable).
// Label synonyms → snapshot form fields. Numbers accept $, thousands
// separators ("1,234,567" / "1 234 567") and K/M suffixes ("1.2M").
const NUM = String.raw`\$?\s*([\d][\d.,]*(?:\s\d{3})*)\s*([km])?\b`
const FIELD_PATTERNS = [
  ['money', new RegExp(String.raw`(?:total\s*money|money|cash|bank|balance)\s*[:\-]?\s*${NUM}`, 'i')],
  ['epm', new RegExp(String.raw`(?:epm|earnings?\s*per\s*hour|per\s*hour)\s*[:\-]?\s*${NUM}`, 'i')],
  ['rp', new RegExp(String.raw`\b(?:rp|rank|level)\b\s*[:\-]?\s*${NUM}`, 'i')],
  ['playerKills', new RegExp(String.raw`\b(?:player\s*)?kills?\b\s*[:\-]?\s*${NUM}`, 'i')],
  ['playerDeaths', new RegExp(String.raw`\b(?:player\s*)?deaths?\b\s*[:\-]?\s*${NUM}`, 'i')],
  ['missionsSuccess', new RegExp(String.raw`missions?\s*(?:success(?:ful|es)?|passed)\s*[:\-]?\s*${NUM}`, 'i')],
  ['missionsCompleted', new RegExp(String.raw`missions?\s*(?:completed|done|played)?\s*[:\-]?\s*${NUM}`, 'i')],
  ['heistsSuccess', new RegExp(String.raw`heists?\s*(?:success(?:ful|es)?|passed)\s*[:\-]?\s*${NUM}`, 'i')],
  ['heistsCompleted', new RegExp(String.raw`heists?\s*(?:completed|done|played)?\s*[:\-]?\s*${NUM}`, 'i')],
]

function parseNumber(raw, suffix) {
  const n = Number(raw.replace(/[\s,]/g, '').replace(/\.$/, ''))
  if (Number.isNaN(n)) return null
  if (suffix?.toLowerCase() === 'k') return Math.round(n * 1_000)
  if (suffix?.toLowerCase() === 'm') return Math.round(n * 1_000_000)
  return n
}

// Raw OCR text → partial snapshot fields ({ money, playerKills, ... })
export function extractStats(text) {
  const found = {}
  for (const [field, re] of FIELD_PATTERNS) {
    const m = text.match(re)
    if (m) {
      const v = parseNumber(m[1], m[2])
      if (v != null) found[field] = v
    }
  }
  return found
}
