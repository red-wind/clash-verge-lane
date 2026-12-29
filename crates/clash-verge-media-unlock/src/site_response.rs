use std::time::{Duration, Instant};

use reqwest::{Client, ClientBuilder};
use serde::Serialize;

use super::UnlockCheck;

#[derive(Serialize, specta::Type)]
pub struct SiteResponseTarget {
    pub name: &'static str,
    pub host: &'static str,
}

#[derive(Serialize, specta::Type)]
#[serde(rename_all = "camelCase")]
pub struct SiteResponse {
    pub status: u16,
    pub elapsed_ms: u32,
}

pub fn site_response_targets() -> impl Iterator<Item = SiteResponseTarget> {
    let x = SiteResponseTarget {
        name: "X",
        host: "x.com",
    };
    std::iter::once(x).chain(UnlockCheck::ALL.iter().map(|check| SiteResponseTarget {
        name: check.name(),
        host: match check {
            UnlockCheck::BilibiliChinaMainland | UnlockCheck::BilibiliHkMcTw => "www.bilibili.com",
            UnlockCheck::ChatGptWeb => "chatgpt.com",
            UnlockCheck::Claude => "claude.ai",
            UnlockCheck::Gemini => "gemini.google.com",
            UnlockCheck::MuseAi => "muse.ai",
            UnlockCheck::YouTubePremium => "www.youtube.com",
            UnlockCheck::BahamutAnime => "ani.gamer.com.tw",
            UnlockCheck::Netflix => "www.netflix.com",
            UnlockCheck::DisneyPlus => "www.disneyplus.com",
            UnlockCheck::PrimeVideo => "www.primevideo.com",
            UnlockCheck::Spotify => "www.spotify.com",
            UnlockCheck::TikTok => "www.tiktok.com",
        },
    }))
}

fn site_url(host: &str) -> Option<String> {
    site_response_targets()
        .find(|target| target.host == host)
        .map(|target| format!("https://{}/", target.host))
}

fn site_client() -> ClientBuilder {
    Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .timeout(Duration::from_secs(8))
}

pub async fn check_site_response(proxy: reqwest::Proxy, host: &str) -> Result<SiteResponse, String> {
    let url = site_url(host).ok_or("Unknown response test site")?;
    let client = site_client().proxy(proxy).build().map_err(|error| error.to_string())?;
    measure(&client, &url).await.map_err(|error| error.to_string())
}

async fn measure(client: &Client, url: &str) -> reqwest::Result<SiteResponse> {
    let request = client.head(url);
    let start = Instant::now();
    let response = request.send().await?;
    Ok(SiteResponse {
        status: response.status().as_u16(),
        elapsed_ms: (start.elapsed().as_millis() as u32).max(1),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::{
        io::{AsyncBufReadExt as _, AsyncWriteExt as _, BufReader},
        net::TcpListener,
        time::sleep,
    };

    #[test]
    fn targets_cover_unlock_services_and_x_without_arbitrary_destinations() {
        let targets: Vec<_> = site_response_targets().collect();
        for item in crate::default_unlock_items() {
            assert!(targets.iter().any(|target| target.name == item.name));
        }
        assert_eq!(site_url("x.com").as_deref(), Some("https://x.com/"));
        for invalid in [
            "x.com:443",
            "x.com/path",
            "x.com@localhost",
            "127.0.0.1",
            "x.com.example.org",
        ] {
            assert_eq!(site_url(invalid), None);
        }
    }

    #[tokio::test]
    async fn measures_headers_and_reports_the_first_status_without_following_redirects() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let url = format!("http://{}/", listener.local_addr().unwrap());
        let client = site_client().no_proxy().build().unwrap();
        let server = async {
            let (mut connection, _) = listener.accept().await.unwrap();
            drop(listener);
            let mut request = BufReader::new(&mut connection);
            let mut line = String::new();
            request.read_line(&mut line).await.unwrap();
            assert_eq!(line, "HEAD / HTTP/1.1\r\n");
            while line != "\r\n" {
                line.clear();
                assert_ne!(request.read_line(&mut line).await.unwrap(), 0);
            }
            sleep(Duration::from_millis(15)).await;
            connection
                .write_all(
                    b"HTTP/1.1 302 Found\r\nLocation: /login\r\nContent-Length: 1000000\r\nConnection: close\r\n\r\n",
                )
                .await
                .unwrap();
        };
        let (_, response) = tokio::join!(server, measure(&client, &url));
        let result = response.unwrap();
        assert_eq!(result.status, 302);
        assert!(result.elapsed_ms >= 10);
    }

    #[tokio::test]
    async fn sends_the_target_to_the_selected_proxy_and_fails_when_the_tunnel_is_refused() {
        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let proxy = reqwest::Proxy::all(format!("http://{}", listener.local_addr().unwrap())).unwrap();
        let server = async {
            let (mut connection, _) = listener.accept().await.unwrap();
            let mut line = String::new();
            BufReader::new(&mut connection).read_line(&mut line).await.unwrap();
            assert!(line.starts_with("CONNECT x.com:443 "));
            connection.write_all(b"HTTP/1.1 502 Bad Gateway\r\n\r\n").await.unwrap();
        };
        let (_, response) = tokio::join!(server, check_site_response(proxy, "x.com"));
        assert!(response.is_err());
    }
}
