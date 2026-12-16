# Registration voucher

The mobile frontend presents one seller-contact voucher after a confirmed new registration. Signing in, saving business details and approving business verification never create a voucher. Business approval and a submitted, eligible bid are required before redemption.

The gift reuses the approved 3D choreography over the marketplace. Collecting the voucher saves the presentation to Profile without spending it. The same foil card is shown there directly, in color before use and monochrome afterward. There is no Rewards section.

Development authentication and entitlement state are local fixtures. In a live system, the server must decide whether a registration is new, issue the entitlement idempotently, restore it for returning accounts, and redeem it atomically against an eligible bid. The client must not infer eligibility from the entry route or from local storage.
