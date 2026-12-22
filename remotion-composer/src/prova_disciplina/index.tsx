import React from "react";
import { Composition, registerRoot } from "remotion";
import { ProvaDisciplina, FPS, TOTAL } from "./ProvaDisciplina";
const Root: React.FC = () => <Composition id="ProvaDisciplina" component={ProvaDisciplina} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
