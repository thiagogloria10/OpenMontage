import React from "react";
import { Composition, registerRoot } from "remotion";
import { LoteFoco, CFGS, FPS, total } from "./LoteFoco";
const Root: React.FC = () => <>{CFGS.map((c) => <Composition key={c.id} id={`LoteFoco${c.id}`} component={LoteFoco} defaultProps={{ c }} durationInFrames={Math.round(total(c) * FPS)} fps={FPS} width={1080} height={1920} />)}</>;
registerRoot(Root);
