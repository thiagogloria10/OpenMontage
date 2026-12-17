import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorteBase, Props } from "../corte_base/CorteBase";
import { CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import props from "./props.json";

// Montagem: o câmbio quebra, ele fala como reagiu, a chegada e o troféu; mensagem final em cima.
const P = props as unknown as Props;
const CorteSextaMarcha: React.FC = () => <CorteBase {...P} />;
const Root: React.FC = () => (
  <Composition id="CorteSextaMarcha" component={CorteSextaMarcha} durationInFrames={Math.round((P.dur + CARTAO_DUR) * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
