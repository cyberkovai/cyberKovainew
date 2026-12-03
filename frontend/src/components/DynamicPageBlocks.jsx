import React from 'react';
import DynamicSeoBlock from './DynamicSeoBlock';

/**
 * Renders a page's built-in sections, custom sections, and CTA blocks
 * in the exact order configured in the SEO Management builder.
 * Falls back to `children` while loading or if no dynamic blocks exist.
 */
export default function DynamicPageBlocks({ blocks, builtinSections = {}, children }) {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    if (children) return <>{children}</>;
    return (
      <>
        {Object.entries(builtinSections).map(([key, node]) => (
          <React.Fragment key={key}>{node}</React.Fragment>
        ))}
      </>
    );
  }

  const renderedBuiltinKeys = new Set();

  return (
    <>
      {blocks.map((block) => {
        if (!block || block.visible === false) return null;

        if (block.type === 'cta' || !block.is_builtin) {
          return <DynamicSeoBlock key={block.id} block={block} />;
        }

        if (block.section_key && builtinSections[block.section_key]) {
          renderedBuiltinKeys.add(block.section_key);
          return (
            <React.Fragment key={block.id}>
              {builtinSections[block.section_key]}
            </React.Fragment>
          );
        }

        return null;
      })}
    </>
  );
}
