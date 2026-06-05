// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "forge-std/Script.sol";
import "../src/CreditRegistry.sol";

contract Deploy is Script {
    function run() external returns (CreditRegistry registry) {
        uint256 pk = vm.envUint("PRIVATE_KEY");
        vm.startBroadcast(pk);
        registry = new CreditRegistry();
        vm.stopBroadcast();
        console2.log("CreditRegistry deployed at:", address(registry));
        console2.log("Owner:", registry.owner());
    }
}
