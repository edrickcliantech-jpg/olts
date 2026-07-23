import pytest
from app.drivers.huawei.parsers import HuaweiParser

def test_parse_system_info():
    output = """
    VERSION : MA5600V800R018C00
    PATCH   : SPH209
    PRODUCT : MA5683T
    Uptime is 100 days, 10 hours, 30 minutes
    """
    info = HuaweiParser.parse_system_info(output)
    assert info["version"] == "MA5600V800R018C00"
    assert info["patch"] == "SPH209"
    assert info["product"] == "MA5683T"
    assert info["uptime"] == "100 days, 10 hours, 30 minutes"

def test_parse_boards():
    output = """
    -------------------------------------------------------------------------
    SlotID  BoardName  Status          SubType0  SubType1    Online/Offline
    -------------------------------------------------------------------------
    0       H805GPFD   Normal          
    1       H805GPFD   Normal          
    6       H802SCUN   Active_normal   
    8       H801X2CS   Normal          
    -------------------------------------------------------------------------
    """
    boards = HuaweiParser.parse_boards(output)
    assert len(boards) == 4
    assert boards[0]["slot"] == 0
    assert boards[0]["name"] == "H805GPFD"
    assert boards[2]["slot"] == 6
    assert boards[2]["status"] == "Active_normal"

def test_parse_cpu():
    output = "CPU usage: 5%  1-minute CPU usage: 6%  5-minute CPU usage: 7%"
    cpu = HuaweiParser.parse_cpu(output)
    assert cpu["current"] == 5
    assert cpu["m1"] == 6
    assert cpu["m5"] == 7

def test_parse_memory():
    output = "Memory occupancy: 75%"
    mem = HuaweiParser.parse_memory(output)
    assert mem["usage"] == 75

def test_parse_temperature():
    output = "The temperature of the board: 30C( 86F)"
    temp = HuaweiParser.parse_temperature(output)
    assert temp["celsius"] == 30

def test_parse_onus():
    output = """
    -----------------------------------------------------------------------------
    F/S/P   ONT-ID   Control-flag   Run-state   Config-state   Match-state
    -----------------------------------------------------------------------------
    0/0/0   0        active         online      normal         match
    0/0/0   1        active         offline     normal         match
    -----------------------------------------------------------------------------
    """
    onus = HuaweiParser.parse_onus(output)
    assert len(onus) == 2
    assert onus[0]["fsp"] == "0/0/0"
    assert onus[0]["id"] == 0
    assert onus[0]["state"] == "online"
    assert onus[1]["state"] == "offline"

def test_parse_onu_traffic():
    output = """
    Ont port traffic:
    ---------------------------------------------------------------------------
    Ont 0/0/0:1
    ---------------------------------------------------------------------------
    Receive packet total                          : 1000000 packet
    Receive byte total                            : 100000000 byte
    Transmit packet total                         : 500000 packet
    Transmit byte total                           : 50000000 byte
    """
    traffic = HuaweiParser.parse_onu_traffic(output)
    assert traffic["rx_packets"] == 1000000
    assert traffic["rx_bytes"] == 100000000
    assert traffic["tx_packets"] == 500000
    assert traffic["tx_bytes"] == 50000000

def test_parse_onu_ports():
    output = """
    Ont port info:
    ---------------------------------------------------------------------------
    Ont 0/0/0:1
    ---------------------------------------------------------------------------
    PortID  PortType  AdminState  OperState  Speed
    0       eth       enable      up         1000M
    1       eth       enable      down       --
    """
    ports = HuaweiParser.parse_onu_ports(output)
    assert len(ports) == 2
    assert ports[0]["port_id"] == "0"
    assert ports[0]["oper_state"] == "up"
    assert ports[0]["speed"] == "1000M"
    assert ports[1]["oper_state"] == "down"

def test_parse_onu_detail():
    output = """
    Ont 0/0/0:1
    ---------------------------------------------------------------------------
    Ont SN                                   : 48575443AABBCCDD
    Description                              : Customer Unit
    Software Version                         : V800R018C00
    Run state                                : online
    """
    detail = HuaweiParser.parse_onu_detail(output)
    assert detail["sn"] == "48575443AABBCCDD"
    assert detail["description"] == "Customer Unit"
    assert detail["software_version"] == "V800R018C00"
    assert detail["state"] == "online"

def test_parse_alarms():
    output = """
    ---------------------------------------------------------------------------
    AlarmID  AlarmName                AlarmLevel  EventTime
    ---------------------------------------------------------------------------
    0x000001  Communication Failure    Critical    2023-06-17 10:00:00
    0x000002  Power Loss               Major       2023-06-17 10:05:00
    ---------------------------------------------------------------------------
    """
    alarms = HuaweiParser.parse_alarms(output)
    assert len(alarms) == 2
    assert alarms[0]["alarm_id"] == "0x000001"
    assert alarms[0]["alarm_level"] == "Critical"
    assert alarms[1]["alarm_name"] == "Power Loss"

def test_parse_onu_signal_unknown_command():
    output = "  % Unknown command, the error locates at '^'"
    signal = HuaweiParser.parse_onu_signal(output)
    assert signal == {}

def test_parse_autofind_onus():
    output = """
    ---------------------------------------------------------------------------
    F/S/P    ONT-ID   SN               State
    ---------------------------------------------------------------------------
    0/0/0    0        48575443AABBCCDD   offline
    0/1/0    2        48575443EEFF1122   offline
    ---------------------------------------------------------------------------
    """
    onus = HuaweiParser.parse_autofind_onus(output)
    assert len(onus) == 2
    assert onus[0]["fsp"] == "0/0/0"
    assert onus[0]["id"] == 0
    assert onus[0]["state"] == "offline"
    assert onus[1]["fsp"] == "0/1/0"
    assert onus[1]["id"] == 2

def test_parse_autofind_onus_no_onts():
    output = "does not exist"
    onus = HuaweiParser.parse_autofind_onus(output)
    assert onus == []

def test_parse_autofind_onus_empty():
    output = ""
    onus = HuaweiParser.parse_autofind_onus(output)
    assert onus == []
