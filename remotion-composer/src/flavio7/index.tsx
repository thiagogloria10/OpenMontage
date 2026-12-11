import React from "react";
import { Composition, registerRoot } from "remotion";
import { CorteMonitor, TOTAL_CM } from "./CorteMonitor";
const Root: React.FC = () => (<Composition id="CorteMonitor" component={CorteMonitor} durationInFrames={Math.ceil(TOTAL_CM * 30)} fps={30} width={1080} height={1920} />);
registerRoot(Root);
