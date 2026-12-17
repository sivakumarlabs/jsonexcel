/** Sample documents shared by the XML tools, so each page demonstrates itself. */

export const XML_ORDERS = `<?xml version="1.0" encoding="UTF-8"?>
<orders exported="2024-05-01">
  <order id="1041" status="paid">
    <customer>
      <name>Ana Silva</name>
      <email>ana.silva@example.com</email>
      <city>Lisbon</city>
    </customer>
    <total currency="EUR">120.50</total>
    <items>
      <item sku="TEA-01" qty="2">Green tea</item>
      <item sku="CUP-04" qty="1">Glass cup</item>
    </items>
  </order>
  <order id="1042" status="pending">
    <customer>
      <name>Ben Kim</name>
      <email>ben.kim@example.com</email>
      <city>Seoul</city>
    </customer>
    <total currency="USD">18.00</total>
    <items>
      <item sku="BAG-02" qty="1">Tote bag</item>
    </items>
  </order>
  <order id="1043" status="shipped">
    <customer>
      <name>Daniel Okafor</name>
      <email>daniel.okafor@example.com</email>
      <city>Lagos</city>
    </customer>
    <total currency="USD">98.00</total>
    <items>
      <item sku="TEA-01" qty="1">Green tea</item>
      <item sku="POT-03" qty="1">Tea pot</item>
    </items>
    <!-- Gift wrap requested -->
    <note><![CDATA[Leave at the door & ring twice]]></note>
  </order>
</orders>
`;

/** The same orders with a few mistakes, for the validator and formatter. */
export const XML_BROKEN = `<?xml version="1.0" encoding="UTF-8"?>
<orders>
  <order id="1041" status="paid">
    <customer>Ana Silva & Co</customer>
    <total currency="EUR">120.50</total>
  </order>
  <order id="1042" status="pending">
    <customer>Ben Kim</customer>
    <total currency="USD">18.00</Total>
  </order>
</orders>
`;
