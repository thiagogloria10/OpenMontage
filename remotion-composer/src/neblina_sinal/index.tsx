import React from "react";
import { Composition, registerRoot } from "remotion";
import { NeblinaSinal, FPS, TOTAL } from "./NeblinaSinal";
const Root: React.FC = () => <Composition id="NeblinaSinal" component={NeblinaSinal} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />;
registerRoot(Root);
