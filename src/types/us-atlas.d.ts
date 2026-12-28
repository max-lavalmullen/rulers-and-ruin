// Type declarations for us-atlas TopoJSON datasets
declare module 'us-atlas/states-10m.json' {
  import type { Topology, GeometryCollection } from 'topojson-specification';
  const topology: Topology<{
    states: GeometryCollection<{ name?: string }>;
    nation: GeometryCollection;
  }>;
  export default topology;
}

declare module 'us-atlas/states-albers-10m.json' {
  import type { Topology, GeometryCollection } from 'topojson-specification';
  const topology: Topology<{
    states: GeometryCollection<{ name?: string }>;
    nation: GeometryCollection;
  }>;
  export default topology;
}
