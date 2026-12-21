import React from "react";
import { Composition, registerRoot } from "remotion";
import { SuaVaga, TOTAL, FPS } from "./SuaVaga";
const Root: React.FC = () => (
  <Composition id="SuaVaga" component={SuaVaga} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
