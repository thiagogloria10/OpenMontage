import React from "react";
import { Composition, registerRoot } from "remotion";
import { Sonho7, TOTAL } from "./Sonho7";

const Root: React.FC = () => (
  <Composition id="Sonho7" component={Sonho7} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
