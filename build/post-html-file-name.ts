export function postHtmlFileName(filename: string) {
  const match = filename.match(/^((?:en\/)?posts)\/([^/]+)\/index\.html$/)

  if (!match) return filename

  return match[1] + '/' + decodeURIComponent(match[2]) + '/index.html'
}
