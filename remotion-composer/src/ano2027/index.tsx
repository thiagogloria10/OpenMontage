import React from "react";
import { Composition, registerRoot } from "remotion";
import { Anim2027, TOTAL } from "./Ano2027";

const Root: React.FC = () => (
  <Composition id="Ano2027" component={Anim2027} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
