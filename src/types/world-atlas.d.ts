// Type declarations for world-atlas TopoJSON datasets
declare module 'world-atlas/countries-110m.json' {
  import type { Topology, GeometryCollection } from 'topojson-specification';
  const topology: Topology<{
    countries: GeometryCollection<{ name?: string }>;
    land: GeometryCollection;
  }>;
  export default topology;
}

declare module 'world-atlas/land-110m.json' {
  import type { Topology, GeometryCollection } from 'topojson-specification';
  const topology: Topology<{
    land: GeometryCollection;
  }>;
  export default topology;
}

declare module 'world-atlas/countries-50m.json' {
  import type { Topology, GeometryCollection } from 'topojson-specification';
  const topology: Topology<{
    countries: GeometryCollection<{ name?: string }>;
    land: GeometryCollection;
  }>;
  export default topology;
}
