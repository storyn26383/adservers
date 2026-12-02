import fs from 'fs'

const DOMAIN_LIST_URLS = [
  'https://adguardteam.github.io/HostlistsRegistry/assets/filter_1.txt',
  'https://adguardteam.github.io/HostlistsRegistry/assets/filter_30.txt',
  'https://adguardteam.github.io/HostlistsRegistry/assets/filter_50.txt',
  'https://adguardteam.github.io/AdGuardSDNSFilter/Filters/filter.txt',
  'https://filters.adtidy.org/extension/ublock/filters/2_optimized.txt',
  'https://filters.adtidy.org/extension/ublock/filters/11_optimized.txt',
  'https://filters.adtidy.org/extension/ublock/filters/224_optimized.txt',
  'https://filter.futa.gg/hosts_domains.txt',
]
const CUSTOM_DOMAINS = [
  'm.vpon.com',
  'abr.ge',
  'e.axon.ai',
]
const RETRY_DELAYS_MS = [5_000, 15_000]
const LINES_PER_SPLIT_FILE = 100_000
const SPLIT_FILE_PATTERN = /^adservers-\d+\.txt$/

async function fetchDomainList(url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} responded with HTTP ${response.status}`)

  const body = await response.text()
  const domains = body.split('\n')
    .filter((line) => !line.startsWith('!') && !line.startsWith('#'))
    .map((line) => line
      .trim()
      .replace(/^\|\|/, '.')
      .replace(/^:\/\//, '')
      .replace(/\^$/, '')
      .replace(/\^\$important$/, '')
    )
    .filter((line) => line)
  if (domains.length === 0) throw new Error(`${url} returned no domains`)

  return domains
}

async function fetchDomainListWithRetry(url: string, retryDelaysMs = RETRY_DELAYS_MS): Promise<string[]> {
  const [delayMs, ...remainingDelaysMs] = retryDelaysMs
  if (delayMs === undefined) return fetchDomainList(url)

  return fetchDomainList(url).catch(async (error) => {
    console.warn(`${error.message}, retrying in ${delayMs / 1000}s`)
    await Bun.sleep(delayMs)
    return fetchDomainListWithRetry(url, remainingDelaysMs)
  })
}

async function fetchAdservers() {
  const domains = await Promise.all(DOMAIN_LIST_URLS.map((url) => fetchDomainListWithRetry(url)))
  const adservers = [...new Set([ ...CUSTOM_DOMAINS, ...domains.flat()])]
    .filter((domain) => domain.match(/^\.?([a-zA-Z0-9-_*]+\.)+[a-zA-Z]{2,}$/))

  return adservers
}

function formatYaml(domains: string[]) {
  const items = domains.map(d => `  - '${d.startsWith('.') ? '+' + d : d}'`)
  return `payload:\n${items.join('\n')}`
}

function formatLines(domains: string[]) {
  return `${domains.join('\n')}\n`
}

function writeOutputs(adservers: string[]) {
  fs.readdirSync('.')
    .filter((file) => SPLIT_FILE_PATTERN.test(file))
    .forEach((file) => fs.rmSync(file))

  fs.writeFileSync('adservers.txt', formatLines(adservers))
  fs.writeFileSync('adservers.yaml', `${formatYaml(adservers)}\n`)
  for (let start = 0; start < adservers.length; start += LINES_PER_SPLIT_FILE) {
    const splitNumber = start / LINES_PER_SPLIT_FILE + 1
    fs.writeFileSync(`adservers-${splitNumber}.txt`, formatLines(adservers.slice(start, start + LINES_PER_SPLIT_FILE)))
  }
}

writeOutputs(await fetchAdservers())
