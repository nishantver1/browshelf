package com.browshelf.app.blocking

import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors

fun main() {
    val providerGame = "https://www.merriam-webster.com/games/quordle/"
    check(allowedNavigation(providerGame))
    val gamePolicy = NetworkPolicy(debug = false)
    val providerAd = "https://pagead2.googlesyndication.com/ad.js"
    gamePolicy.navigate(providerGame)
    check(!gamePolicy.blocks(providerAd, false))
    gamePolicy.configure(NETWORK_PREFIX)
    check(gamePolicy.blocks(providerAd, false))
    check(!gamePolicy.blocks(providerGame, true))
    gamePolicy.configure(NETWORK_PREFIX + "www.merriam-webster.com")
    check(!gamePolicy.blocks(providerAd, false))
    for (url in listOf("https://game.example/play?q=a%20b", "HTTP://localhost:8080/", "https://[::1]/"))
        check(allowedNavigation(url))
    for (url in listOf("file:///tmp", "content://example", "javascript:void(0)", "intent://game",
        "https:///no-host", "https://user@game.example", "https://:443/", "https://bad%40host/",
        "https://example.com\\bad", "https://bad host/"))
        check(!allowedNavigation(url))
    for (ip in listOf("127.0.0.1", "10.1.2.3", "192.168.1.1", "172.16.0.1", "169.254.169.254", "100.64.0.1", "::1", "::ffff:127.0.0.1", "fc00::1", "fe80::1", "2002:7f00:1::"))
        check(!com.browshelf.app.catalogs.publicAddress(java.net.InetAddress.getByName(ip)))
    for (ip in listOf("8.8.8.8","2606:4700:4700::1111"))
        check(com.browshelf.app.catalogs.publicAddress(java.net.InetAddress.getByName(ip)))
    val prefix = "browshelf-network-v1:"
    val exact = "HTTPS://PAGEAD2.GOOGLESYNDICATION.COM.:443/ad.js"
    val apex = "http://googleads.g.doubleclick.net/"
    val child = "https://a.b.googleads.g.doubleclick.net/image"
    val policy = NetworkPolicy(debug = false)
    fun blocked(url: String) = policy.blocks(url, false)
    policy.navigate("https://game.example/")
    check(!blocked(exact))
    policy.configure(prefix)
    check(blocked(exact) && blocked(apex) && blocked(child))
    check(!policy.blocks(exact, true))
    val time = NetworkPolicy(debug = false)
    time.navigate("https://timeguessr.com/")
    time.configure(prefix + ";timeguessr.com;3")
    check(!time.blocks("https://timeguessr.com/", true))
    check(time.blocks("https://timeguessr.com/asset.js", false))
    time.configure(null)
    check(!time.blocks("https://timeguessr.com/asset.js", false))
    for (url in listOf(
        "https://x.pagead2.googlesyndication.com/", "https://notgoogleads.g.doubleclick.net/",
        "https://googleads.g.doubleclick.net.evil.example/", "https://game.example/?u=$exact",
        "data:text/plain,ok", "ftp://googleads.g.doubleclick.net/", "://", "https:///missing",
        "https://googleads.g.doubleclick.net:99999/", "http://googleads.g.doubleclick.net/%ZZ",
        "https://googleads.g.doubleclick.net@game.example/", "https://user@googleads.g.doubleclick.net/"
    )) check(!blocked(url))
    policy.configure(prefix + "*.googleads.g.doubleclick.net,pagead2.googlesyndication.com")
    check(!blocked(exact) && !blocked(child) && blocked(apex))
    policy.configure(prefix + "*.game.example")
    check(blocked(child))
    policy.navigate("https://Login.Game.Example./")
    check(!blocked(child))
    policy.navigate("bad url")
    check(!blocked(child))
    policy.navigate("https://game.example/")
    policy.configure(null)
    check(!blocked(child))

    val fixture = NetworkPolicy(debug = true)
    val ad = "http://localhost:8099/mock-ad.svg?123"
    val game = "http://localhost:8099/game.svg?123"
    for (p in listOf(policy, fixture)) {
        p.navigate("http://127.0.0.1:8099/network.html")
        check(!p.blocks(ad, false))
        p.configure(prefix)
        check(p.blocks(ad, false) == (p === fixture))
        check(!p.blocks(game, false) && !p.blocks(ad, true))
    }
    fixture.navigate("https://game.example/")
    check(!fixture.blocks(ad, false))

    // Both valid snapshots exempt the ad, one by site and one by resource.
    val site = prefix + "game.example"
    val resource = prefix + "googleads.g.doubleclick.net"
    policy.navigate("https://game.example/")
    policy.configure(site)
    val pool = Executors.newFixedThreadPool(5)
    val start = CountDownLatch(5)
    try {
        val tasks = (0..4).map { index ->
            pool.submit {
                start.countDown()
                start.await()
                repeat(10000) {
                    if (index == 0) policy.configure(if (it % 2 == 0) resource else site)
                    else check(!blocked(apex))
                }
            }
        }
        tasks.forEach { it.get() }
    } finally {
        pool.shutdownNow()
    }
    testCounters()
    testFilters()
    println("NetworkPolicy checks passed (including 40,000 concurrent reads)")
}
