#![no_std]
//! LumenPrompt: creator-owned AI prompts on Stellar.
//!
//! A prompt is recorded with its creator, a SHA-256 hash of the prompt text, a sealed (encrypted)
//! copy of the text and the generated image. The creator can list it for sale. A buyer pays in
//! XLM or USDC (the creator picks when listing) and gets access, recorded on-chain. The split is fixed in code:
//! 5% to the platform, 95% to the creator. When the prompt is a remix, 10% of the price goes to
//! the creator of the original, so the creator of the remix gets 85%.
//!
//! There is no admin and no upgrade function. Fees and splits can't be changed after deployment.

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    Address, Bytes, BytesN, Env, String, Vec,
};

/// Platform fee, in basis points of the price.
pub const PLATFORM_BPS: i128 = 500;
/// Share of a remix's price that goes to the creator of the original prompt.
pub const ORIGINAL_BPS: i128 = 1_000;
const BPS: i128 = 10_000;
const MAX_TITLE: u32 = 80;
const MAX_IMAGE: u32 = 600;
const MAX_SEALED: u32 = 4_096;
const MAX_PAGE: u32 = 30;
/// Prices are in stroops (1 XLM = 10,000,000). Upper bound: 1,000,000 XLM.
const MAX_PRICE: i128 = 10_000_000_000_000;
const DAY: u32 = 17_280;
const KEEP: u32 = 120 * DAY;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    NotFound = 1,
    NotCreator = 2,
    NotListed = 3,
    OwnPrompt = 4,
    AlreadyOwned = 5,
    BadPrice = 6,
    NoAccess = 7,
    BadInput = 8,
    BadToken = 9,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Prompt {
    pub id: u64,
    pub creator: Address,
    pub title: String,
    /// Where the image can be fetched. It never contains the prompt text.
    pub image: String,
    /// SHA-256 of the prompt text, so a buyer can check what they received.
    pub hash: BytesN<32>,
    /// The prompt text, encrypted by the LumenPrompt server. Only buyers can get it opened.
    pub sealed: Bytes,
    /// The prompt this one remixes, if any.
    pub parent: Option<u64>,
    /// What the price is in: the XLM or the USDC Stellar Asset Contract.
    pub token: Address,
    pub price: i128,
    pub listed: bool,
    pub sales: u32,
    pub remixes: u32,
    pub created: u64,
}

#[contracttype]
#[derive(Clone, Debug, Default, Eq, PartialEq)]
pub struct Stats {
    pub created: u32,
    pub sold: u32,
    pub remixed: u32,
    /// Earned in XLM, in stroops.
    pub earned: i128,
    /// Earned in USDC, in its smallest unit (7 decimals).
    pub earned_usdc: i128,
}

#[contracttype]
#[derive(Clone)]
enum Key {
    Platform,
    Xlm,
    Usdc,
    Count,
    Prompt(u64),
    Access(Address, u64),
    Stats(Address),
}

#[contractevent(topics = ["minted"])]
pub struct MintedEvent {
    #[topic]
    pub id: u64,
    pub creator: Address,
    pub parent: Option<u64>,
}

#[contractevent(topics = ["listed"])]
pub struct ListedEvent {
    #[topic]
    pub id: u64,
    pub price: i128,
    pub token: Address,
}

#[contractevent(topics = ["unlisted"])]
pub struct UnlistedEvent {
    #[topic]
    pub id: u64,
}

#[contractevent(topics = ["bought"])]
pub struct BoughtEvent {
    #[topic]
    pub id: u64,
    pub buyer: Address,
    pub price: i128,
    pub token: Address,
}

#[contract]
pub struct LumenPrompt;

fn load(env: &Env, id: u64) -> Prompt {
    let key = Key::Prompt(id);
    match env.storage().persistent().get::<_, Prompt>(&key) {
        Some(p) => {
            env.storage().persistent().extend_ttl(&key, DAY, KEEP);
            p
        }
        None => panic_with_error!(env, Error::NotFound),
    }
}

fn save(env: &Env, p: &Prompt) {
    let key = Key::Prompt(p.id);
    env.storage().persistent().set(&key, p);
    env.storage().persistent().extend_ttl(&key, DAY, KEEP);
}

fn stats_of(env: &Env, who: &Address) -> Stats {
    env.storage()
        .persistent()
        .get(&Key::Stats(who.clone()))
        .unwrap_or_default()
}

fn save_stats(env: &Env, who: &Address, s: &Stats) {
    let key = Key::Stats(who.clone());
    env.storage().persistent().set(&key, s);
    env.storage().persistent().extend_ttl(&key, DAY, KEEP);
}

fn access(env: &Env, who: &Address, p: &Prompt) -> bool {
    *who == p.creator
        || env
            .storage()
            .persistent()
            .has(&Key::Access(who.clone(), p.id))
}

fn credit(env: &Env, s: &mut Stats, token: &Address, amount: i128) {
    let usdc: Address = env.storage().instance().get(&Key::Usdc).unwrap();
    if *token == usdc {
        s.earned_usdc += amount;
    } else {
        s.earned += amount;
    }
}

fn bump(env: &Env) {
    env.storage().instance().extend_ttl(DAY, KEEP);
}

#[contractimpl]
impl LumenPrompt {
    /// `platform` receives the 5% fee. `xlm` and `usdc` are the Stellar Asset Contracts prices can be in.
    pub fn __constructor(env: Env, platform: Address, xlm: Address, usdc: Address) {
        env.storage().instance().set(&Key::Platform, &platform);
        env.storage().instance().set(&Key::Xlm, &xlm);
        env.storage().instance().set(&Key::Usdc, &usdc);
        env.storage().instance().set(&Key::Count, &0u64);
        bump(&env);
    }

    /// Record a new prompt and its image. To remix, pass `parent`: the creator must own or have
    /// bought the parent, and the parent's creator is credited.
    pub fn mint(
        env: Env,
        creator: Address,
        title: String,
        image: String,
        hash: BytesN<32>,
        sealed: Bytes,
        parent: Option<u64>,
    ) -> u64 {
        creator.require_auth();
        if title.is_empty()
            || title.len() > MAX_TITLE
            || image.is_empty()
            || image.len() > MAX_IMAGE
        {
            panic_with_error!(&env, Error::BadInput);
        }
        if sealed.is_empty() || sealed.len() > MAX_SEALED {
            panic_with_error!(&env, Error::BadInput);
        }
        if let Some(pid) = parent {
            let mut original = load(&env, pid);
            if !access(&env, &creator, &original) {
                panic_with_error!(&env, Error::NoAccess);
            }
            original.remixes += 1;
            save(&env, &original);
            let mut s = stats_of(&env, &original.creator);
            s.remixed += 1;
            save_stats(&env, &original.creator, &s);
        }
        let id: u64 = env
            .storage()
            .instance()
            .get::<_, u64>(&Key::Count)
            .unwrap_or(0)
            + 1;
        env.storage().instance().set(&Key::Count, &id);
        bump(&env);
        let p = Prompt {
            id,
            creator: creator.clone(),
            title,
            image,
            hash,
            sealed,
            parent,
            token: env.storage().instance().get(&Key::Xlm).unwrap(),
            price: 0,
            listed: false,
            sales: 0,
            remixes: 0,
            created: env.ledger().timestamp(),
        };
        save(&env, &p);
        let mut s = stats_of(&env, &creator);
        s.created += 1;
        save_stats(&env, &creator, &s);
        MintedEvent {
            id,
            creator,
            parent,
        }
        .publish(&env);
        id
    }

    /// Put a prompt on the marketplace, or change its price, in XLM or USDC. Creator only.
    pub fn list(env: Env, creator: Address, id: u64, price: i128, token: Address) {
        creator.require_auth();
        let mut p = load(&env, id);
        if p.creator != creator {
            panic_with_error!(&env, Error::NotCreator);
        }
        if price <= 0 || price > MAX_PRICE {
            panic_with_error!(&env, Error::BadPrice);
        }
        let xlm: Address = env.storage().instance().get(&Key::Xlm).unwrap();
        let usdc: Address = env.storage().instance().get(&Key::Usdc).unwrap();
        if token != xlm && token != usdc {
            panic_with_error!(&env, Error::BadToken);
        }
        p.price = price;
        p.token = token.clone();
        p.listed = true;
        save(&env, &p);
        ListedEvent { id, price, token }.publish(&env);
    }

    /// Take a prompt off the marketplace. Buyers who already paid keep their access.
    pub fn unlist(env: Env, creator: Address, id: u64) {
        creator.require_auth();
        let mut p = load(&env, id);
        if p.creator != creator {
            panic_with_error!(&env, Error::NotCreator);
        }
        p.listed = false;
        save(&env, &p);
        UnlistedEvent { id }.publish(&env);
    }

    /// Buy access to a listed prompt. The price is split in the same transaction.
    pub fn buy(env: Env, buyer: Address, id: u64) {
        buyer.require_auth();
        let mut p = load(&env, id);
        if !p.listed {
            panic_with_error!(&env, Error::NotListed);
        }
        if buyer == p.creator {
            panic_with_error!(&env, Error::OwnPrompt);
        }
        let key = Key::Access(buyer.clone(), id);
        if env.storage().persistent().has(&key) {
            panic_with_error!(&env, Error::AlreadyOwned);
        }
        let tok = token::Client::new(&env, &p.token);
        let platform: Address = env.storage().instance().get(&Key::Platform).unwrap();
        let fee = p.price * PLATFORM_BPS / BPS;
        let original = p.parent.map(|pid| load(&env, pid).creator);
        let cut = if original.is_some() {
            p.price * ORIGINAL_BPS / BPS
        } else {
            0
        };
        let to_creator = p.price - fee - cut;

        tok.transfer(&buyer, &platform, &fee);
        tok.transfer(&buyer, &p.creator, &to_creator);
        if let Some(oc) = &original {
            tok.transfer(&buyer, oc, &cut);
            let mut s = stats_of(&env, oc);
            credit(&env, &mut s, &p.token, cut);
            save_stats(&env, oc, &s);
        }

        env.storage().persistent().set(&key, &true);
        env.storage().persistent().extend_ttl(&key, DAY, KEEP);
        p.sales += 1;
        save(&env, &p);
        let mut s = stats_of(&env, &p.creator);
        s.sold += 1;
        credit(&env, &mut s, &p.token, to_creator);
        save_stats(&env, &p.creator, &s);
        bump(&env);
        BoughtEvent {
            id,
            buyer,
            price: p.price,
            token: p.token.clone(),
        }
        .publish(&env);
    }

    /// True for the creator and for anyone who bought the prompt.
    pub fn has_access(env: Env, who: Address, id: u64) -> bool {
        let p = load(&env, id);
        access(&env, &who, &p)
    }

    pub fn get(env: Env, id: u64) -> Prompt {
        load(&env, id)
    }

    pub fn count(env: Env) -> u64 {
        env.storage().instance().get(&Key::Count).unwrap_or(0)
    }

    /// Newest first: prompts `before`, `before - 1`, … (pass 0 for the latest), at most 30.
    pub fn page(env: Env, before: u64, limit: u32) -> Vec<Prompt> {
        let count: u64 = env.storage().instance().get(&Key::Count).unwrap_or(0);
        let mut id = if before == 0 || before > count + 1 {
            count
        } else {
            before - 1
        };
        let limit = if limit == 0 || limit > MAX_PAGE {
            MAX_PAGE
        } else {
            limit
        };
        let mut out = Vec::new(&env);
        while id > 0 && out.len() < limit {
            if let Some(p) = env
                .storage()
                .persistent()
                .get::<_, Prompt>(&Key::Prompt(id))
            {
                out.push_back(p);
            }
            id -= 1;
        }
        out
    }

    pub fn stats(env: Env, who: Address) -> Stats {
        stats_of(&env, &who)
    }

    pub fn platform(env: Env) -> Address {
        env.storage().instance().get(&Key::Platform).unwrap()
    }

    /// The payment assets: XLM first, then USDC.
    pub fn tokens(env: Env) -> Vec<Address> {
        let mut v = Vec::new(&env);
        v.push_back(
            env.storage()
                .instance()
                .get::<_, Address>(&Key::Xlm)
                .unwrap(),
        );
        v.push_back(
            env.storage()
                .instance()
                .get::<_, Address>(&Key::Usdc)
                .unwrap(),
        );
        v
    }
}

#[cfg(test)]
mod test;
