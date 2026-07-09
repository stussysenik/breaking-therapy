// One tee as a full-page statement. The message is the display headline (real
// <h1> under the WebGL SDF layer), the parametric artwork renders inline server-
// side, sizes are a native radio set (sold-out = disabled, never hidden), and a
// single native form posts the chosen variant to the cart. Any handle the port
// can't resolve (unknown or malformed) degrades to the 404 statement — no throw
// crosses the page.
import type { ReactNode } from "react";
import { StoryMode } from "@kernel/story/mode";
import { Handle } from "@kernel/core/brand";
import { generate } from "@kernel/design";
import { Money } from "@kernel/model";
import type { Product } from "@kernel/model";
import type { CommercePort } from "@ports/commerce";
import { StoryPage } from "../components/story/StoryPage";
import { DisplayHeadline } from "../components/webgl/DisplayHeadline";
import { NotFoundPage } from "./NotFoundPage";

export interface TeePageProps {
  readonly commerce: CommercePort;
  readonly handle: string;
}

function BuyForm({ product }: { readonly product: Product }): ReactNode {
  const firstAvailable = product.variants.find((v) => v.available);
  return (
    <form className="tee-buy" method="post" action="/cart/add">
      <input type="hidden" name="handle" value={String(product.handle)} />
      <fieldset className="tee-sizes">
        <legend className="tee-sizes__legend">size</legend>
        {product.variants.map((variant) => (
          <label key={variant.id} className="tee-size" data-available={variant.available}>
            <input
              type="radio"
              name="variantId"
              value={variant.id}
              disabled={!variant.available}
              defaultChecked={variant.id === firstAvailable?.id}
            />
            <span className="tee-size__label">{variant.size}</span>
          </label>
        ))}
      </fieldset>
      <button type="submit" className="tee-add">
        add to cart — {Money.format(product.price)}
      </button>
    </form>
  );
}

export async function TeePage({ commerce, handle }: TeePageProps): Promise<ReactNode> {
  const parsed = Handle.make(handle);
  if (parsed.kind === "err") return <NotFoundPage />;

  const result = await commerce.getProduct(parsed.value);
  if (result.kind === "err") return <NotFoundPage />;
  const product = result.value;

  return (
    <StoryPage mode={StoryMode.statement}>
      <DisplayHeadline>{product.statement}</DisplayHeadline>
      <div
        className="tee-art"
        aria-hidden="true"
        dangerouslySetInnerHTML={{ __html: generate(product.artwork) }}
      />
      <BuyForm product={product} />
    </StoryPage>
  );
}
