/// <reference types="vite/client" />

declare module 'three' {
  export class Group {
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };
  }
  export class Mesh {
    scale: { x: number; y: number; z: number };
    position: { x: number; y: number; z: number };
    rotation: { x: number; y: number; z: number };
  }
  export namespace MathUtils {
    export function lerp(x: number, y: number, t: number): number;
  }
  const anyContent: any;
  export default anyContent;
}

declare global {
  namespace JSX {
    interface IntrinsicElements {
      group: any;
      mesh: any;
      cylinderGeometry: any;
      boxGeometry: any;
      sphereGeometry: any;
      meshStandardMaterial: any;
      ambientLight: any;
      directionalLight: any;
      pointLight: any;
      [elemName: string]: any;
    }
  }
}

declare module '*.jpg' {
  const content: string;
  export default content;
}

declare module '*.png' {
  const content: string;
  export default content;
}

declare module '*.svg' {
  const content: string;
  export default content;
}

declare module '*.glb' {
  const content: string;
  export default content;
}
