// domutils 4.1 is the first release without the December 2026 advisories, and
// 4.0 stopped re-exporting domhandler's node checks. cheerio 1.2.0,
// cheerio-select 2 and css-select 5 still read them from here, so this adds
// them back. See scripts/dependency-overrides.json.
export * from 'domutils-current';
export { hasChildren, isCDATA, isComment, isDocument, isTag, isText } from 'domhandler';
