declare module "*.webp" {
  const url: string;
  export default url;
}
declare module "*.png" {
  const url: string;
  export default url;
}
declare module "*.svg" {
  const url: string;
  export default url;
}
declare module "*.jpg" {
  const url: string;
  export default url;
}
declare module "*.wav" {
  const url: string;
  export default url;
}
declare module "*.woff2" {
  const url: string;
  export default url;
}
declare module "*.mp3" {
  const url: string;
  export default url;
}
// A model arrives as bytes: new GLTFLoader().parseAsync(model.buffer, "").then(…)
declare module "*.glb" {
  const data: Uint8Array<ArrayBuffer>;
  export default data;
}
