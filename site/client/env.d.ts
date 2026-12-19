// Guest scripts are bundled as text (site/build.ts: loader ".sh": "text").
declare module "*.sh" {
  const text: string;
  export default text;
}
