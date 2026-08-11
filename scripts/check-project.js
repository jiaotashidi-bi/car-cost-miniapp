const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '..')
const appConfig = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'))
const failures = []

function checkFile(relativePath) {
  if (!fs.existsSync(path.join(root, relativePath))) failures.push(`缺少文件：${relativePath}`)
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(absolute) : [absolute]
  })
}

appConfig.pages.forEach((page) => {
  ;['.js', '.json', '.wxml', '.wxss'].forEach((extension) => checkFile(`${page}${extension}`))
})

appConfig.tabBar.list.forEach((item) => {
  if (!appConfig.pages.includes(item.pagePath)) failures.push(`TabBar 页面未注册：${item.pagePath}`)
})

walk(root)
  .filter((file) => file.endsWith('.json'))
  .forEach((file) => {
    try {
      JSON.parse(fs.readFileSync(file, 'utf8'))
    } catch (error) {
      failures.push(`JSON 无法解析：${path.relative(root, file)} (${error.message})`)
    }
  })

walk(root)
  .filter((file) => file.endsWith('.js') && !file.includes(`${path.sep}scripts${path.sep}`))
  .forEach((file) => {
    try {
      new vm.Script(fs.readFileSync(file, 'utf8'), { filename: file })
    } catch (error) {
      failures.push(`JavaScript 语法错误：${path.relative(root, file)} (${error.message})`)
    }
  })

if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}

console.log(`检查通过：${appConfig.pages.length} 个页面，配置与 JavaScript 语法正常。`)
