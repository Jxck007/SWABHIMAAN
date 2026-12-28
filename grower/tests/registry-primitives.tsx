import assert from "node:assert/strict"
import { renderToStaticMarkup } from "react-dom/server"
import { Badge } from "../src/components/ui/badge"
import { Skeleton } from "../src/components/ui/skeleton"
import {
  Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow,
} from "../src/components/ui/table"

const stock = renderToStaticMarkup(
  <Table>
    <TableCaption>Stock</TableCaption>
    <TableHeader><TableRow><TableHead scope="col">Produce</TableHead></TableRow></TableHeader>
    <TableBody><TableRow><TableCell>Okra</TableCell></TableRow></TableBody>
  </Table>,
)
assert.match(stock, /<table[^>]+data-slot="table"/)
assert.match(stock, /<caption[^>]*>Stock<\/caption>/)
assert.match(stock, /<th[^>]+scope="col"[^>]*>Produce<\/th>/)
assert.match(stock, /<td[^>]*>Okra<\/td>/)
const stockBadge = renderToStaticMarkup(<Badge asChild variant="secondary"><a href="/stock">In stock</a></Badge>)
assert.match(stockBadge, /^<a[^>]+data-variant="secondary"[^>]*>In stock<\/a>$/)
assert.match(stockBadge, /text-on-secondary/)
const loading = renderToStaticMarkup(<Skeleton aria-hidden="true" />)
assert.match(loading, /motion-safe:animate-pulse/)
assert.match(loading, /aria-hidden="true"/)
console.log("Registry primitive markup smoke test passed")
