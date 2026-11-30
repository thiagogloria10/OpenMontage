import React from "react";
import { Composition, registerRoot } from "remotion";
import { Nunca, TOTAL } from "./Nunca";
import { NuncaTexto, TOTAL_TEXTO } from "./NuncaTexto";

const Root: React.FC = () => (
  <>
    <Composition id="Nunca" component={Nunca} durationInFrames={Math.ceil(TOTAL * 30)} fps={30} width={1080} height={1920} />
    <Composition id="NuncaTexto" component={NuncaTexto} durationInFrames={Math.ceil(TOTAL_TEXTO * 30)} fps={30} width={1080} height={1920} />
  </>
);
registerRoot(Root);
