import React from "react";
import { Composition, registerRoot } from "remotion";
import { Moonlight, TOTAL } from "./Moonlight";

const Root: React.FC = () => (
  <Composition id="Moonlight" component={Moonlight} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
