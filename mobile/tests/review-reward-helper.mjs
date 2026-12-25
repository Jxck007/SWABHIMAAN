// Public and development builds must never present a gift immediately after access.
export async function dismissReviewPresentation(page) {
  const preview=page.getByTestId('reward-preview').filter({visible:true});
  const earned=page.getByTestId('first-bid-reward').filter({visible:true});
  if(await preview.count()||await earned.count()) throw new Error('Reward must wait until both post-login checks');
}
