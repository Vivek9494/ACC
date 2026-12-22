/** Metro resolves bundled images to a numeric asset id. */
declare module '*.png' {
  const source: number;
  export default source;
}
