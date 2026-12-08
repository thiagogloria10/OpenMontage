import React from "react";
import { Composition, registerRoot } from "remotion";
import { Sonho8, TOTAL } from "./Sonho8";

const Root: React.FC = () => (
  <Composition id="Sonho8" component={Sonho8} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
