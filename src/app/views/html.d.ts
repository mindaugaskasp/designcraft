/* Static markup kept in .html files and inlined by the build. */
declare module "*.html" {
  const markup: string;
  export default markup;
}
