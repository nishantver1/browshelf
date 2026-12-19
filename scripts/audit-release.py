"""Verify a distribution candidate with the independent local certificate pin."""
from release_config import OUTPUT, certificate, filename, options, verify, verify_distribution

if __name__ == "__main__":
    args = options()
    apk = args.apk or OUTPUT / filename(args.abi)
    verify(apk, args.abi, certificate())
    verify_distribution(apk)
