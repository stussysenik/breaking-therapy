// The drop — a server component in gallery mode. It asks the CommercePort for the
// catalog and lays every tee out as a statement + inline parametric artwork +
// backend-formatted price on paper, hairline-ruled. Zero client JS: the SVG is
// generated server-side from each product's design. An empty (or failed) drop
// degrades to the brand's "nothing to break yet" statement rather than a bare grid.
import type { ReactNode } from "react";
import { StoryMode } from "@kernel/story/mode";
import { generate } from "@kernel/design";
import { Money } from "@kernel/model";
import type { Product } from "@kernel/model";
import type { CommercePort } from "@ports/commerce";
import { StoryPage } from "../components/story/StoryPage";

export interface DropsPageProps {
  readonly commerce: CommercePort;
}

function DropCard({ product }: { readonly product: Product }): ReactNode {
  return (
    <li className="drop-cell">
      <a className="drop-cell__link" href={`/tees/${product.handle}`}>
        <span
          className="drop-cell__art"
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: generate(product.artwork) }}
        />
        <span className="drop-cell__statement">{product.statement}</span>
        <span className="drop-cell__price">from {Money.format(product.price)}</span>
      </a>
    </li>
  );
}

export async function DropsPage({ commerce }: DropsPageProps): Promise<ReactNode> {
  const result = await commerce.listProducts();
  const products = result.kind === "ok" ? result.value : [];

  if (products.length === 0) {
    return (
      <StoryPage mode={StoryMode.gallery}>
        <p className="drop-empty">nothing to break yet. the next drop is coming.</p>
      </StoryPage>
    );
  }

  return (
    <StoryPage mode={StoryMode.gallery}>
      <ul className="drop-grid">
        {products.map((product) => (
          <DropCard key={product.handle} product={product} />
        ))}
      </ul>
    </StoryPage>
  );
}
