import React from "react";
import { Composition, registerRoot } from "remotion";
import { Enchente, TOTAL_EN } from "./Enchente";

const Root: React.FC = () => (
  <Composition id="Enchente" component={Enchente} durationInFrames={Math.ceil(TOTAL_EN * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
