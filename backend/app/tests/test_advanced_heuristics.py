import unittest
import os
import math
from app.services.scanner_service import ScannerService

class TestAdvancedHeuristics(unittest.TestCase):
    def test_entropy_calculation(self):
        # Create a temp file with low entropy
        path = "low_entropy.test"
        with open(path, "wb") as f:
            f.write(b"A" * 1000)
        
        entropy = ScannerService.calculate_entropy(path)
        os.remove(path)
        self.assertLess(entropy, 1.0)
        
        # Create a temp file with high entropy (random)
        path = "high_entropy.test"
        with open(path, "wb") as f:
            f.write(os.urandom(1000))
            
        entropy = ScannerService.calculate_entropy(path)
        os.remove(path)
        self.assertGreater(entropy, 7.0)

    def test_partition_detection(self):
        partitions = ScannerService.get_all_partitions()
        self.assertTrue(len(partitions) > 0)
        self.assertIn("C:\\", partitions)

if __name__ == "__main__":
    unittest.main()
