// ============================================================================
// Empacota a extensão (../extension/mercadolivre) em public/downloads/*.zip.
// A pasta da extensão fica FORA do repositório (../extension) para não inflar o repo.
// ZIP "store" (sem compressão) gerado sem dependência externa — os arquivos são
// pequenos e o download precisa ser um ZIP válido para "Carregar sem compactação".
//
// Uso: npm run build:extension
// ============================================================================

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const ROOT = process.cwd()
const SOURCE = join(ROOT, '..', 'extension', 'mercadolivre')
const OUT_DIR = join(ROOT, 'public', 'downloads')
const STORE_BUILD = process.argv.includes('--store')
const OUT_FILE = join(
  OUT_DIR,
  STORE_BUILD ? 'vupia-extensao-mercadolivre-store.zip' : 'vupia-extensao-mercadolivre.zip',
)

function walk(directory, base = directory) {
  const files = []
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const full = join(directory, entry.name)
    if (entry.isDirectory()) {
      files.push(...walk(full, base))
    } else if (entry.isFile()) {
      files.push({
        name: relative(base, full).split(sep).join('/'),
        data: readFileSync(full),
      })
    }
  }
  return files
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
})()

function crc32(buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff]
  }
  return (crc ^ 0xffffffff) >>> 0
}

function buildZip(files) {
  const localParts = []
  const centralParts = []
  let offset = 0

  for (const file of files) {
    const name = Buffer.from(file.name, 'utf8')
    const crc = crc32(file.data)
    const size = file.data.length

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4) // version needed
    local.writeUInt16LE(0x0800, 6) // UTF-8
    local.writeUInt16LE(0, 8) // store
    local.writeUInt16LE(0, 10) // time
    local.writeUInt16LE(0, 12) // date
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(size, 18)
    local.writeUInt32LE(size, 22)
    local.writeUInt16LE(name.length, 26)
    local.writeUInt16LE(0, 28)
    localParts.push(local, name, file.data)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4) // version made by
    central.writeUInt16LE(20, 6) // version needed
    central.writeUInt16LE(0x0800, 8) // UTF-8
    central.writeUInt16LE(0, 10) // store
    central.writeUInt16LE(0, 12) // time
    central.writeUInt16LE(0, 14) // date
    central.writeUInt32LE(crc, 16)
    central.writeUInt32LE(size, 20)
    central.writeUInt32LE(size, 24)
    central.writeUInt16LE(name.length, 28)
    // extra/comment/disk/internal/external = 0
    central.writeUInt32LE(offset, 42)
    centralParts.push(central, name)

    offset += local.length + name.length + size
  }

  const centralBuffer = Buffer.concat(centralParts)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(0, 4)
  end.writeUInt16LE(0, 6)
  end.writeUInt16LE(files.length, 8)
  end.writeUInt16LE(files.length, 10)
  end.writeUInt32LE(centralBuffer.length, 12)
  end.writeUInt32LE(offset, 16)
  end.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, centralBuffer, end])
}

/**
 * Build da LOJA: remove a página/botão de diagnóstico POC. O ZIP do front
 * continua com o POC para testes internos. A VERSÃO vem do manifest de origem
 * (antes era fixa aqui e o ZIP saía com número velho).
 */
function transformStoreFiles(files) {
  return files
    .filter((file) => !['options.html', 'options.js'].includes(file.name))
    .map((file) => {
      if (file.name === 'manifest.json') {
        const manifest = JSON.parse(file.data.toString('utf8'))
        delete manifest.options_ui
        return { ...file, data: Buffer.from(JSON.stringify(manifest, null, 2) + '\n') }
      }
      if (file.name === 'popup.html') {
        const html = file.data
          .toString('utf8')
          .replace(/^\s*<button id="open-poc"[^\n]*\n/m, '')
        return { ...file, data: Buffer.from(html) }
      }
      if (file.name === 'popup.js') {
        const js = file.data
          .toString('utf8')
          .replace(
            /document\.getElementById\('open-poc'\)\.addEventListener\('click', \(\) => \{\n\s*chrome\.runtime\.openOptionsPage\(\)\n\}\)\n?/,
            '',
          )
        return { ...file, data: Buffer.from(js) }
      }
      if (file.name === 'README.txt') {
        const text = file.data.toString('utf8').split('\nTeste de coleta (POC)')[0]
        return { ...file, data: Buffer.from(text) }
      }
      return file
    })
}

if (!statSync(SOURCE, { throwIfNoEntry: false })) {
  console.error(`Pasta não encontrada: ${SOURCE}`)
  process.exit(1)
}

const walked = walk(SOURCE).sort((a, b) => a.name.localeCompare(b.name))
const files = STORE_BUILD ? transformStoreFiles(walked) : walked
mkdirSync(OUT_DIR, { recursive: true })
const zip = buildZip(files)
writeFileSync(OUT_FILE, zip)
console.log(
  `Extensão ${STORE_BUILD ? 'da LOJA (sem POC)' : 'de teste'} empacotada: ` +
    `${relative(ROOT, OUT_FILE)} (${(zip.length / 1024).toFixed(0)} KB, ${files.length} arquivos)`,
)
