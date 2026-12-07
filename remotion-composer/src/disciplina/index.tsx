import React from "react";
import { Composition, registerRoot } from "remotion";
import { Disciplina, TOTAL } from "./Disciplina";

const Root: React.FC = () => (
  <Composition id="Disciplina" component={Disciplina} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
