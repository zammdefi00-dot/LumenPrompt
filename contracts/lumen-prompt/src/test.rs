extern crate std;

use super::*;
use soroban_sdk::{
    testutils::Address as _, token::StellarAssetClient, Address, Bytes, BytesN, Env, String,
};

const XLM: i128 = 10_000_000;

struct T {
    env: Env,
    c: LumenPromptClient<'static>,
    tok: token::Client<'static>,
    usdc: token::Client<'static>,
    platform: Address,
}

fn setup() -> T {
    let env = Env::default();
    env.mock_all_auths();
    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer.clone());
    let usac = env.register_stellar_asset_contract_v2(issuer);
    let platform = Address::generate(&env);
    let id = env.register(
        LumenPrompt,
        (platform.clone(), sac.address(), usac.address()),
    );
    let c = LumenPromptClient::new(&env, &id);
    let tok = token::Client::new(&env, &sac.address());
    let usdc = token::Client::new(&env, &usac.address());
    T {
        env,
        c,
        tok,
        usdc,
        platform,
    }
}

impl T {
    fn user(&self, xlm: i128) -> Address {
        let a = Address::generate(&self.env);
        if xlm > 0 {
            StellarAssetClient::new(&self.env, &self.tok.address).mint(&a, &(xlm * XLM));
        }
        a
    }
    fn mint(&self, who: &Address, parent: Option<u64>) -> u64 {
        self.c.mint(
            who,
            &String::from_str(&self.env, "Neon koi in the rain"),
            &String::from_str(&self.env, "/api/img/abc"),
            &BytesN::from_array(&self.env, &[7; 32]),
            &Bytes::from_array(&self.env, &[1, 2, 3]),
            &parent,
        )
    }
}

#[test]
fn mint_records_the_prompt_and_counts_it() {
    let t = setup();
    let alice = t.user(0);
    let id = t.mint(&alice, None);
    assert_eq!(id, 1);
    let p = t.c.get(&1);
    assert_eq!(p.creator, alice);
    assert!(!p.listed);
    assert_eq!(t.c.count(), 1);
    assert_eq!(t.c.stats(&alice).created, 1);
    assert!(t.c.has_access(&alice, &1));
}

#[test]
fn buying_splits_95_to_the_creator_and_5_to_the_platform() {
    let t = setup();
    let alice = t.user(0);
    let bob = t.user(100);
    t.mint(&alice, None);
    t.c.list(&alice, &1, &(10 * XLM), &t.tok.address);
    assert!(!t.c.has_access(&bob, &1));
    t.c.buy(&bob, &1);
    assert_eq!(t.tok.balance(&alice), 95 * XLM / 10);
    assert_eq!(t.tok.balance(&t.platform), 5 * XLM / 10);
    assert_eq!(t.tok.balance(&bob), 90 * XLM);
    assert!(t.c.has_access(&bob, &1));
    let s = t.c.stats(&alice);
    assert_eq!((s.sold, s.earned), (1, 95 * XLM / 10));
    assert_eq!(t.c.get(&1).sales, 1);
}

#[test]
fn a_remix_needs_access_and_credits_the_original() {
    let t = setup();
    let alice = t.user(0);
    let bob = t.user(100);
    let carol = t.user(100);
    t.mint(&alice, None);
    t.c.list(&alice, &1, &(10 * XLM), &t.tok.address);
    // Bob can't remix a prompt he hasn't bought.
    assert_eq!(
        t.c.try_mint(
            &bob,
            &String::from_str(&t.env, "Koi, remixed"),
            &String::from_str(&t.env, "/api/img/def"),
            &BytesN::from_array(&t.env, &[8; 32]),
            &Bytes::from_array(&t.env, &[4]),
            &Some(1),
        ),
        Err(Ok(Error::NoAccess.into()))
    );
    t.c.buy(&bob, &1);
    let remix = t.mint(&bob, Some(1));
    assert_eq!(t.c.get(&1).remixes, 1);
    assert_eq!(t.c.stats(&alice).remixed, 1);
    assert_eq!(t.c.get(&remix).parent, Some(1));

    // Carol buys the remix: 5% platform, 10% to Alice, 85% to Bob.
    t.c.list(&bob, &remix, &(20 * XLM), &t.tok.address);
    let alice_before = t.tok.balance(&alice);
    let bob_before = t.tok.balance(&bob);
    let platform_before = t.tok.balance(&t.platform);
    t.c.buy(&carol, &remix);
    assert_eq!(t.tok.balance(&alice) - alice_before, 2 * XLM);
    assert_eq!(t.tok.balance(&bob) - bob_before, 17 * XLM);
    assert_eq!(t.tok.balance(&t.platform) - platform_before, XLM);
    assert_eq!(t.tok.balance(&carol), 80 * XLM);
}

#[test]
fn the_split_always_adds_up_to_the_price() {
    let t = setup();
    let alice = t.user(0);
    let bob = t.user(1_000);
    t.mint(&alice, None);
    t.c.list(&alice, &1, &1_234_567, &t.tok.address);
    t.c.buy(&bob, &1);
    assert_eq!(
        t.tok.balance(&alice) + t.tok.balance(&t.platform),
        1_234_567
    );
}

#[test]
fn you_cannot_buy_your_own_prompt_or_buy_twice() {
    let t = setup();
    let alice = t.user(100);
    let bob = t.user(100);
    t.mint(&alice, None);
    t.c.list(&alice, &1, &XLM, &t.tok.address);
    assert_eq!(t.c.try_buy(&alice, &1), Err(Ok(Error::OwnPrompt.into())));
    t.c.buy(&bob, &1);
    assert_eq!(t.c.try_buy(&bob, &1), Err(Ok(Error::AlreadyOwned.into())));
}

#[test]
fn only_the_creator_can_list_and_prices_must_be_sane() {
    let t = setup();
    let alice = t.user(0);
    let bob = t.user(0);
    t.mint(&alice, None);
    assert_eq!(
        t.c.try_list(&bob, &1, &XLM, &t.tok.address),
        Err(Ok(Error::NotCreator.into()))
    );
    assert_eq!(
        t.c.try_list(&alice, &1, &0, &t.tok.address),
        Err(Ok(Error::BadPrice.into()))
    );
    assert_eq!(
        t.c.try_list(&alice, &1, &-5, &t.tok.address),
        Err(Ok(Error::BadPrice.into()))
    );
    assert_eq!(t.c.try_unlist(&bob, &1), Err(Ok(Error::NotCreator.into())));
}

#[test]
fn unlisted_prompts_cannot_be_bought_but_buyers_keep_access() {
    let t = setup();
    let alice = t.user(0);
    let bob = t.user(100);
    let carol = t.user(100);
    t.mint(&alice, None);
    assert_eq!(t.c.try_buy(&bob, &1), Err(Ok(Error::NotListed.into())));
    t.c.list(&alice, &1, &XLM, &t.tok.address);
    t.c.buy(&bob, &1);
    t.c.unlist(&alice, &1);
    assert_eq!(t.c.try_buy(&carol, &1), Err(Ok(Error::NotListed.into())));
    assert!(t.c.has_access(&bob, &1));
}

#[test]
fn a_buyer_without_enough_money_gets_nothing() {
    let t = setup();
    let alice = t.user(0);
    let bob = t.user(1);
    t.mint(&alice, None);
    t.c.list(&alice, &1, &(5 * XLM), &t.tok.address);
    assert!(t.c.try_buy(&bob, &1).is_err());
    assert!(!t.c.has_access(&bob, &1));
    assert_eq!(t.tok.balance(&bob), XLM);
}

#[test]
fn bad_input_is_refused() {
    let t = setup();
    let alice = t.user(0);
    let r = t.c.try_mint(
        &alice,
        &String::from_str(&t.env, ""),
        &String::from_str(&t.env, "/api/img/x"),
        &BytesN::from_array(&t.env, &[0; 32]),
        &Bytes::from_array(&t.env, &[1]),
        &None,
    );
    assert_eq!(r, Err(Ok(Error::BadInput.into())));
    let r = t.c.try_mint(
        &alice,
        &String::from_str(&t.env, "ok"),
        &String::from_str(&t.env, "/api/img/x"),
        &BytesN::from_array(&t.env, &[0; 32]),
        &Bytes::new(&t.env),
        &None,
    );
    assert_eq!(r, Err(Ok(Error::BadInput.into())));
    assert_eq!(t.c.try_get(&9), Err(Ok(Error::NotFound.into())));
}

#[test]
fn page_returns_newest_first() {
    let t = setup();
    let alice = t.user(0);
    for _ in 0..5 {
        t.mint(&alice, None);
    }
    let ids: std::vec::Vec<u64> = t.c.page(&0, &3).iter().map(|p| p.id).collect();
    assert_eq!(ids, [5, 4, 3]);
    let ids: std::vec::Vec<u64> = t.c.page(&3, &10).iter().map(|p| p.id).collect();
    assert_eq!(ids, [2, 1]);
    assert_eq!(t.c.page(&1, &10).len(), 0);
}

#[test]
fn every_action_needs_the_signers_authorisation() {
    let env = Env::default();
    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer.clone());
    let usac = env.register_stellar_asset_contract_v2(issuer);
    let id = env.register(
        LumenPrompt,
        (Address::generate(&env), sac.address(), usac.address()),
    );
    let c = LumenPromptClient::new(&env, &id);
    let alice = Address::generate(&env);
    // No mocked auth: minting as Alice without her signature fails.
    assert!(c
        .try_mint(
            &alice,
            &String::from_str(&env, "t"),
            &String::from_str(&env, "i"),
            &BytesN::from_array(&env, &[0; 32]),
            &Bytes::from_array(&env, &[1]),
            &None,
        )
        .is_err());
}

#[test]
fn a_prompt_can_be_priced_and_paid_in_usdc() {
    let t = setup();
    let alice = t.user(0);
    let bob = t.user(0);
    StellarAssetClient::new(&t.env, &t.usdc.address).mint(&bob, &(20 * XLM));
    t.mint(&alice, None);
    t.c.list(&alice, &1, &(10 * XLM), &t.usdc.address);
    assert_eq!(t.c.get(&1).token, t.usdc.address);
    t.c.buy(&bob, &1);
    assert_eq!(t.usdc.balance(&alice), 95 * XLM / 10);
    assert_eq!(t.usdc.balance(&t.platform), 5 * XLM / 10);
    assert_eq!(t.usdc.balance(&bob), 10 * XLM);
    let s = t.c.stats(&alice);
    assert_eq!((s.earned, s.earned_usdc), (0, 95 * XLM / 10));
    assert_eq!(t.c.tokens().len(), 2);
}

#[test]
fn only_xlm_and_usdc_are_accepted() {
    let t = setup();
    let alice = t.user(0);
    t.mint(&alice, None);
    let other = t
        .env
        .register_stellar_asset_contract_v2(Address::generate(&t.env));
    assert_eq!(
        t.c.try_list(&alice, &1, &XLM, &other.address()),
        Err(Ok(Error::BadToken.into()))
    );
}
