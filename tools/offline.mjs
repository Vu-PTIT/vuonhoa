import { readFileSync, writeFileSync } from 'node:fs'
const read = (f) => readFileSync(f, 'utf8')
const logo = readFileSync('dist/flowerly.svg').toString('base64')
const garden = readFileSync('dist/garden.jpg').toString('base64')
const html = read('dist/index.html')
  .replaceAll(/(?:\.\/|\/)garden\.jpg/g, 'data:image/jpeg;base64,' + garden)
  .replaceAll(/(?:\.\/|\/)flowerly\.svg/g, 'data:image/svg+xml;base64,' + logo)
const script = html.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/)
const css = html.match(/<link[^>]*href="([^"]+\.css)"[^>]*>/)
const license = read('node_modules/three/LICENSE')
const rose = readFileSync('dist/rose.bin').toString('base64')
const code = read('dist/' + script[1]).replaceAll('</script', '<\\/script')
writeFileSync(
  'dist/FlowerLy.html',
  html
    .replace(css[0], () => '<style>' + read('dist/' + css[1]) + '</style>')
    .replace(
      script[0],
      () =>
        '<script type="module">/*' +
        license +
        '*/\nwindow.roseURL="data:application/octet-stream;base64,' +
        rose +
        '";\n' +
        code +
        '</script>',
    ),
)

// Keep existing bookmarks and file-based saves working.
writeFileSync('dist/Tiem-Hoa-Som-Mai.html', read('dist/FlowerLy.html'))
