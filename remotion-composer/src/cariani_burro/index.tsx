import React from "react";
import { Composition, registerRoot } from "remotion";
import { Corte, TOTAL_CORTE } from "./Corte";

const Root: React.FC = () => (
  <Composition id="Corte" component={Corte} durationInFrames={Math.ceil(TOTAL_CORTE * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
