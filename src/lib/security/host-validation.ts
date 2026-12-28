import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import ipaddr from "ipaddr.js";

interface ValidatedHost {
  address: string;
  tlsServername?: string;
}

interface ResolvedAddress {
  address: string;
  family: number;
}

/**
 * Checks whether an IP address is globally routable.
 */
function isPublicAddress(address: string): boolean {
  try {
    let parsed = ipaddr.parse(address);

    if (parsed.kind() === "ipv6") {
      const ipv6 = parsed as ipaddr.IPv6;

      // Reject IPv6 zone identifiers.
      if (ipv6.zoneId) {
        return false;
      }

      // Convert IPv4-mapped IPv6 addresses to IPv4.
      if (ipv6.isIPv4MappedAddress()) {
        parsed = ipv6.toIPv4Address();
      }
    }

    return parsed.range() === "unicast";
  } catch {
    return false;
  }
}

/**
 * Resolves and validates a database hostname.
 */
export async function resolvePublicDatabaseHost(
  host: string
): Promise<ValidatedHost> {
  let normalized = host.trim().toLowerCase();

  // Remove brackets around IPv6 addresses.
  if (normalized.startsWith("[") && normalized.endsWith("]")) {
    normalized = normalized.slice(1, -1);
  }

  // Reject empty or malformed host values.
  if (
    !normalized ||
    normalized.includes("%") ||
    /[\s/#?@]/.test(normalized)
  ) {
    throw new Error("This database host is not allowed.");
  }

  // Handle direct IPv4 or IPv6 addresses.
  const ipVersion = isIP(normalized);

  if (ipVersion !== 0) {
    if (!isPublicAddress(normalized)) {
      throw new Error("This database host is not allowed.");
    }

    return {
      address: normalized,
    };
  }

  // Resolve the hostname.
  let addresses: ResolvedAddress[];

  try {
    addresses = await lookup(normalized, {
      all: true,
      verbatim: true,
    });
  } catch {
    throw new Error("Could not resolve the database hostname.");
  }

  if (addresses.length === 0) {
    throw new Error("Could not resolve the database hostname.");
  }

  // Reject the hostname if any resolved IP address is unsafe.
  const hasUnsafeAddress = addresses.some(
    (entry: ResolvedAddress) => !isPublicAddress(entry.address)
  );

  if (hasUnsafeAddress) {
    throw new Error("This database host is not allowed.");
  }

  // Return the first validated IP address.
  return {
    address: addresses[0].address,
    tlsServername: normalized.replace(/\.$/, ""),
  };
}