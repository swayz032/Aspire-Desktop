/**
 * Scope every `.scn-*` selector under `.scn` (specificity 0,2,0) so host-page element resets such as
 * `.svo p { margin: 0 }` (0,1,1) can never override the composer's layout (VD-09 D4: on the live canvas every composer
 * margin was silently zero while the lab looked right). Handles comma lists and rules inside @media/@container.
 */
export const scopeToStage = (css: string): string => css.replace(/(^|[{},]\s*)(\.scn-)/gm, '$1.scn $2');
