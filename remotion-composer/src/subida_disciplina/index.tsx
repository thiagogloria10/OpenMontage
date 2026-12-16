import React from "react";
import { Composition, registerRoot } from "remotion";
import { SubidaDisciplina, FPS, TOTAL } from "./SubidaDisciplina";

const Root: React.FC = () => (
  <Composition id="SubidaDisciplina" component={SubidaDisciplina} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
