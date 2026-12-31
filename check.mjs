// Looks over a location's list of objects and its edits before showing or baking.
//
//   node check.mjs L000033
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { applyEdits } from './listed.mjs'

const schema = JSON.parse(readFileSync(new URL('asset/schema/edits.schema.json', import.meta.url), 'utf8'))

// The part of JSON Schema which the file above uses. Returns what is wrong.
export function validate(value, rule, at = '') {
  if (rule.$ref) return validate(value, schema.$defs[rule.$ref.split('/').at(-1)], at)
  const wrong = (what) => [`${at || '全体'}: ${what}`]
  if (rule.oneOf) {
    // The branch is named by its constants (op, type), for a clear message.
    const fits = rule.oneOf.filter((branch) =>
      Object.entries(branch.properties).every(([key, p]) => !('const' in p) || value?.[key] === p.const),
    )
    if (fits.length === 1) return validate(value, fits[0], at)
    return wrong(`op・type の組み合わせがありません (op=${value?.op ?? '—'}, type=${value?.type ?? '—'})`)
  }
  if (rule.enum && !rule.enum.includes(value)) return wrong(`使えない値です: ${JSON.stringify(value)}`)
  const type = Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value
  if (rule.type && rule.type !== type) return wrong(`${rule.type} が必要です: ${JSON.stringify(value)}`)
  const out = []
  if (rule.pattern && !new RegExp(rule.pattern).test(value)) out.push(...wrong(`形式が違います: ${JSON.stringify(value)}`))
  if (value < rule.minimum || value <= rule.exclusiveMinimum) out.push(...wrong(`小さすぎます: ${value}`))
  if (value?.length < rule.minItems || value?.length > rule.maxItems) out.push(...wrong('要素の数が違います'))
  if (rule.items) value.forEach((v, i) => out.push(...validate(v, rule.items, `${at}[${i}]`)))
  for (const key of rule.required ?? []) if (!(key in value)) out.push(...wrong(`"${key}" がありません`))
  for (const [key, v] of Object.entries(rule.properties ? value : {}))
    if (rule.properties[key]) out.push(...validate(v, rule.properties[key], `${at}.${key}`))
    else if (rule.additionalProperties === false) out.push(...wrong(`知らない項目です: "${key}"`))
  return out
}

// `models` says whether a catalogue ID or a file beside the list exists.
export function check(items, edits, models) {
  const errors = validate(edits, schema)
  if (errors.length) return { errors, warnings: [] }
  let result
  try {
    result = applyEdits(items, edits)
  } catch (error) {
    return { errors: [error.message], warnings: [] }
  }
  for (const item of result.items) {
    errors.push(...validate(item, schema.$defs.item, item.id))
    if (item.type === 'model' && !models(item.model)) errors.push(`${item.id}: モデル "${item.model}" がありません`)
  }
  return { errors, warnings: result.warnings }
}

function main(id) {
  const read = (path) => {
    try {
      return JSON.parse(readFileSync(path, 'utf8'))
    } catch (error) {
      console.error(`${path}: ${error.message}`)
      process.exit(1)
    }
  }
  const catalog = read('asset/catalog.json')
  const site = catalog.find((o) => o.id === id)
  if (!site) throw Error('Usage: node check.mjs <landscape ID in asset/catalog.json>')
  const layout = read(join(site.path, 'layout.json'))
  if (!layout.objects) throw Error(id + ' is not built from a list of objects')
  const { errors, warnings } = check(
    read(join(site.path, layout.objects)).items,
    layout.edits ? read(join(site.path, layout.edits)) : [],
    (name) => catalog.some((o) => o.id === name && o.landscape) || existsSync(join(site.path, name)),
  )
  for (const line of warnings) console.log('注意: ' + line)
  for (const line of errors) console.log('誤り: ' + line)
  console.log(`${id}: 誤り ${errors.length} 件、注意 ${warnings.length} 件`)
  if (errors.length) process.exit(1)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv[2])
