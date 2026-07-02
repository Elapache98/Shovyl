import { Plugin } from 'vite';

interface ShovelVitePluginOptions {
    enabled?: boolean;
    repo?: string;
    baseBranch?: string;
    attributePrefix?: string;
    exclude?: RegExp[];
}
declare function shovel(options?: ShovelVitePluginOptions): Plugin;

export { type ShovelVitePluginOptions, shovel as default, shovel };
