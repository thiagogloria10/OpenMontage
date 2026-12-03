import React from "react";
import { Composition, registerRoot } from "remotion";
import { WhatsPlano, TOTAL } from "./WhatsPlano";

const Root: React.FC = () => (
  <Composition id="WhatsPlano" component={WhatsPlano} durationInFrames={Math.round(TOTAL * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
